import { clamp, contact, heldAt, perchAt, type Contact, eachFrame, Flight, launch, position, Shaking, velocity, type Aim, type Impact, type Point, type Sample, type Stage, type Surface } from './flight.ts';
import { Jelly, rubbing } from './jelly.ts';
import { InkSounds, type InkSound } from './inkSound.ts';
import { bumper } from './bump.ts';
import { splashes } from './splashes.ts';
import type { Crowd, Someone } from './crowd.ts';
import { glance, view } from './steady.ts';

// Es el de botzcore (app/src/ui/bots/toss.ts y los suyos). Lo añadido aquí para el CRM es lo de `crowd`: que choquen entre ellos.

type Hooks = {
	inkSound?: InkSound;
	disabled?: () => boolean;
	figure: () => HTMLElement | undefined;
	anticipate?: (x: number, y: number, brace: boolean) => void;
	respond: (kind: Surface | 'launch' | 'jump' | 'hold' | 'shake', force: number) => void;
	tint: () => string;
	onflight: (flying: boolean) => void;
	crowd?: Crowd;
	onmove: (at: number) => void;
	ondrop: () => void;
};

// Keep the seat in the layout as an anchor. Moving just the figure leaves
// status text, shortcuts and the input exactly where they were.
export function toss(seat: HTMLElement, hooks: Hooks, edge?: () => HTMLElement | undefined, returnHome = false) {
	const row = seat.parentElement!;
	const sounds = hooks.inkSound && new InkSounds(hooks.inkSound);
	// What is over all of it: the bar across the top of the page, where there is one. It goes no higher than its
	// foot, and what it leaves up there it leaves on that.
	let bar: Element | null | undefined;
	let ceiling: number | undefined;
	const roof = () => {
		if (ceiling !== undefined) return ceiling;
		if (bar === undefined || (bar && !bar.isConnected)) bar = document.querySelector('header');
		const box = bar?.getBoundingClientRect();
		return ceiling = box && box.top <= 1 && box.width >= view.wide * 0.6 && box.bottom < view.tall / 3 ? Math.max(0, box.bottom) : 0;
	};
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	let hand: { id: number; from: Point; offset: Point; samples: Sample[] } | undefined;
	let figure: HTMLElement | undefined;
	let flight: Flight | undefined;
	let frame = 0;
	let last = 0;
	let dragged = false;
	let spring: Animation | undefined;
	let previous: Contact | undefined;
	let lastX = NaN, lastY = NaN;
	let body = new Jelly();
	let facing: Aim | undefined;
	function anticipate(next?: Aim) {
		if (!hooks.anticipate || (!next && !facing)) return;
		if (next && flight?.tilt) {
			// The eyes are children of the rotated body. Aim in its local axes.
			const radians = flight.tilt * Math.PI / 180;
			const c = Math.cos(radians), s = Math.sin(radians);
			const { x, y } = next;
			next.x = c * x + s * y;
			next.y = c * y - s * x;
		}
		if (next && facing && next.brace === facing.brace && next.x * facing.x + next.y * facing.y > .97) return;
		facing = next;
		hooks.anticipate(next?.x ?? 0, next?.y ?? 0, next?.brace ?? false);
	}
	// What stands on the line it sits on gives way to it, wherever it is.
	const bump = bumper(row, () => figure ?? hooks.figure(), hooks.tint, edge);
	const marks = splashes(row, roof, () => {
		const tab = edge?.();
		return tab && tabOf(tab);
	}, bump);
	// While it is held: where, what tells a shake from a carry, and when it next lets a bead fall.
	let held: Point | undefined;
	let shaking: Shaking | undefined;
	// When it was last picked up off its seat, and when it last let something fall on its way up from it.
	let lifted = -Infinity;
	let shed = false;
	// When something was last tugged off it: for a while after, it has nothing left to let fall of itself.
	let tugged = -Infinity;
	const spent = 1600;
	let dripping: ReturnType<typeof setTimeout> | undefined;

	// Whether it still asks to be put down: since it was picked up, nothing else has happened to it.
	let asking = false;

	/** Says what has happened to it, for it to be shown and heard. */
	function say(kind: Parameters<Hooks['respond']>[0], force: number) {
		asking = kind === 'hold' || kind === 'shake';
		hooks.respond(kind, force);
	}

	/** The colour of what comes off it: resolved once it is taken, for the theme may give it by a name. */
	function ink() {
		tint = hooks.tint();
		if (tint.startsWith('var(')) {
			const shape = (figure ?? hooks.figure())?.querySelector('.shape');
			tint = shape ? getComputedStyle(shape).fill : getComputedStyle(row).color;
		}
	}

	/** A suspended body rarely sheds a bead. Against an edge it wets the surface instead. */
	function drip() {
		dripping = setTimeout(() => {
			if (!hand || !dragged || !held) return;
			// What is being shaken off it is all that comes off it: it drips again once it has been left alone a while.
			if (!reduced.matches && bounds && !contact(held, bounds) && performance.now() - tugged > spent)
				marks.drip(held.x, held.y + bounds.radius * .6, tint);
			drip();
		}, 3600 + Math.random() * 2400);
	}

	/** Let go of with nothing more to happen to it, it is as it was before it was taken. */
	function settle() {
		clearTimeout(dripping);
		held = shaking = undefined;
	}

	// CRM: los demás que hay sobre el campo.
	const sitting = glance(seat);
	const me: Someone = {
		radius: 19,
		held: () => !!held,
		seated: () => !flight && !held,
		speed: () => (flight ? { x: flight.vx, y: flight.vy } : (held && shaking?.speed) || { x: 0, y: 0 }),
		where() {
			if (flight) return { x: flight.x, y: flight.y };
			if (held) return held;
			const box = sitting.get();
			me.radius = box.width / 2;
			return box.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined;
		},
		shove(speed) {
			if (hand || reduced.matches || hooks.disabled?.()) return;
			if (flight) return flight.strike(speed);
			const point = me.where();
			figure = hooks.figure();
			if (!figure || !point) return;
			body = new Jelly();
			invalidate();
			row.setAttribute('data-flying', '');
			hooks.onflight(true);
			figure.style.transformOrigin = 'center';
			ink();
			lastHit = -Infinity;
			say('launch', Math.min(1, Math.hypot(speed.x, speed.y) / 2200));
			flight = new Flight(point, { x: 0, y: 0 }, impact);
			flight.strike(speed);
			last = performance.now();
			frame = requestAnimationFrame(animate);
		}
	};
	const leave = hooks.crowd?.join(me);
	/** Mira si choca con otro, y lo cuenta: los dos se manchan, y a él se le ve en la cara. */
	function meet(at: Point, going: Point) {
		const hit = hooks.crowd?.meet(me, at, going);
		if (!hit) return;
		const now = performance.now();
		if (hit.force > .06) {
			marks.fling(hit.x, hit.y, tint, 2 + Math.round(5 * hit.force), { x: hit.speed.x * .7 + 60, y: hit.speed.y * .7 - 120 });
			if (now - lastHit > 80) {
				lastHit = now;
				sounds?.splash(now, hit.force);
				if (flight) say(hit.speed.x > 0 ? 'left' : 'right', hit.force);
			}
		}
		return hit;
	}
	// Al caer donde ya hay otro, le hace sitio de un saltito; si no acaban de ponerse de acuerdo, se quedan juntos.
	let nudges = 0;
	function settleBy(point: Point) {
		const there = hooks.crowd?.under(me, point);
		if (!there || nudges++ > 2) return void (nudges = 0);
		there.other.shove({ x: there.side * (170 + nudges * 90), y: -430 });
	}

	// The composer can move while a draft grows. Read its position each frame,
	// but only remeasure the seat and header when the layout changes.
	let layout: { half: number; margin: number; x: number; y: number; width: number } | undefined;
	function invalidate() {
		layout = ceiling = fresh = undefined;
		seen.drop();
		if (!flight && !held) bump.wake();
		if (held) { bounds = undefined; show.ask(); }
	}
	const seen = glance(row);
	function measure() {
		const box = seen.get();
		if (!layout || layout.width !== box.width) {
			const anchor = seat.getBoundingClientRect();
			layout = {
				half: seat.offsetWidth / 2, margin: parseFloat(getComputedStyle(seat).marginLeft),
				x: anchor.left + anchor.width / 2 - box.left, y: anchor.bottom - box.bottom, width: box.width
			};
		}
		const { half, margin } = layout;
		const foot = box.bottom + 1;
		const raised = edge?.();
		const tab = raised && tabOf(raised);
		const left = view.seen.left + half;
		const head = view.seen.top + half;
		const right = left + Math.max(0, view.seen.width - 2 * half);
		const bottom = head + Math.max(0, view.seen.height - 2 * half);
		// Under the bar across the top, and never so low that there is no room left over its seat.
		const top = Math.min(head + roof(), Math.max(head, foot - 5 * half));
		const inset = Math.min(margin + half, box.width / 2);
		return {
			left, right, top, bottom, radius: half,
			boxLeft: box.left, boxRight: box.right,
			start: box.left + inset, end: returnHome ? box.left + inset : box.right - inset,
			tab, perch: clamp(foot - half, top, bottom),
			originX: box.left + layout.x, originY: box.bottom + layout.y - half
		};
	}

	// A hand moves more often than the page is drawn. Each move is felt as it comes, for what it does to it; but
	// where everything is on the page is read once a frame, and it is shown where the hand last had it once a frame.
	let fresh: ReturnType<typeof measure> | undefined;
	const show = eachFrame(() => {
		if (!figure || !held || !hand) return;
		const now = performance.now();
		const stage = fresh ?? bounds ?? measure();
		bounds = stage;
		fresh = undefined;
		const dt = Math.min(.05, (now - last) / 1000);
		last = now;
		const pointer = hand.samples[hand.samples.length - 1];
		held = heldAt(pointer, stage);
		if (!reduced.matches) {
			if (shaking && now - pointer.time < 50) meet(held, shaking.speed);
			const v = now - pointer.time < 35 ? shaking?.speed : undefined;
			const touch = contact(held, stage);
			const rub = touch && rubbing(touch.surface, pointer, held, v ?? { x: 0, y: 0 }, stage.perch);
			body.advance(dt, v?.x ?? 0, v?.y ?? 0, true, rub?.pressure, rub);
			figure.style.setProperty('--skin-light', rub ? '.08' : '1');
			if (body.moving || v) show.ask();
		}
		draw(held, stage);
	});

	function trace(point: Point, stage: ReturnType<typeof measure>) {
		if (reduced.matches) return;
		const touch = contact(point, stage);
		if (!touch && Number.isFinite(lastX)) marks.skim(lastX, lastY, point, stage);
		lastX = point.x;
		lastY = point.y;
		if (hand && touch && touch.surface !== previous?.surface)
			marks.press(touch.surface, touch.along, touch.at, tint);
		if (touch && touch.surface === previous?.surface && Math.abs(previous.at - touch.at) < 1) {
			if (Math.abs(touch.along - previous.along) < 1.2) return;
			if (hand && shaking && sounds) {
				const sample = hand.samples[hand.samples.length - 1];
				const rub = rubbing(touch.surface, sample, point, shaking.speed, stage.perch);
				sounds.rub(sample.time, touch.surface, touch.along - previous.along, Math.abs(rub.tangent), rub.load);
			}
			marks.trail(touch.surface, previous.along, touch.along, touch.at, tint, stage.tab);
		}
		if (touch && (touch.surface === 'floor' || touch.surface === 'ceiling') &&
			(point.x <= stage.left + 1 || point.x >= stage.right - 1)) {
			marks.corner(point.x >= stage.right - 1, touch.surface === 'floor', tint);
		}
		previous = touch;
	}

	function draw(point: Point, stage: ReturnType<typeof measure>) {
		if (!figure) return;
		const over = point.y <= perchAt(point.x, stage) && point.x >= stage.boxLeft && point.x <= stage.boxRight;
		figure.style.transform = body.transform(point, stage, over);
		bump.move(point, stage);
	}

	function reset() {
		cancelAnimationFrame(frame);
		show.drop();
		fresh = bounds = layout = ceiling = undefined;
		anticipate();
		if (hand && seat.hasPointerCapture(hand.id)) seat.releasePointerCapture(hand.id);
		previous = undefined;
		lastX = lastY = NaN;
		lifted = -Infinity;
		// Back with nothing having happened to it since it was picked up, it stops asking to be put down.
		if (asking) say('perch', 0);
		settle();
		hand = flight = undefined;
		figure?.style.removeProperty('transform');
		figure?.style.removeProperty('transform-origin');
		figure?.style.removeProperty('--skin-light');
		figure = undefined;
		if (row.hasAttribute('data-flying')) {
			row.removeAttribute('data-flying');
			marks.placed();
			bump.wake();
			hooks.onflight(false);
		}
	}

	function land(point: Point, stage: Stage) {
		reset();
		hooks.onmove(position(point.x, stage));
		// Se acaba de sentar en otro sitio.
		sitting.drop();
		hooks.ondrop();
		if (!reduced.matches) settleBy(point);
	}

	let lastHit = -Infinity;
	let bounds: ReturnType<typeof measure> | undefined;
	let tint = '';
	function impact(hit: Impact) {
		if (reduced.matches) return;
		const now = performance.now();
		// Two walls can meet in a single frame. Mark both, but give the
		// face and voice time to finish one syllable before the next.
		if (!bounds) return;
		if (hit.surface === 'perch') anticipate();
		const rise = hit.shoulder ? bounds.tab?.height ?? 0 : hit.surface === 'perch' ? bounds.perch - hit.y : 0;
		if (hit.shoulder) {
			const y = Math.max(hit.y, bounds.perch + bounds.radius - rise + 4);
			bump.hit('tab', hit.x, y, hit.force);
			marks.fling(hit.x - 3, y, tint, 2 + Math.round(4 * hit.force), { x: -450 * hit.force, y: -280 });
		} else if (hit.surface !== 'perch' || hit.force >= .18) {
			marks.leave(hit, bounds.radius, bounds.boxLeft, tint, bounds.tab, rise);
		}
		if (rise > 0) {
			spring?.cancel();
			spring = edge?.()?.animate([
				{ scale: '1' }, { scale: `1 ${.95 - hit.force * .18}`, offset: .23 },
				{ scale: '1 1.045', offset: .62 }, { scale: '1' }
			], { duration: 260, easing: 'ease-out' });
		}
		if (now - lastHit < 80) return;
		lastHit = now;
		sounds?.splash(now, hit.force);
		say(hit.surface, hit.force);
	}

	function animate(now: number) {
		if (!flight || hooks.disabled?.()) return reset();
		const stage = measure();
		bounds = stage;
		const before = flight.phase;
		const dt = clamp((now - last) / 1000, 0, .05);
		flight.advance(dt, stage);
		if (flight.phase === 'fall') {
			const hit = meet(flight, { x: flight.vx, y: flight.vy });
			if (hit) flight.strike(hit.speed, hit.apart);
		}
		last = now;
		if (flight.phase === 'rest' || reduced.matches) return land(flight, stage);
		if (before === 'crouch' && flight.phase === 'jump') say('jump', .3);
		anticipate(flight.aim(stage));
		body.advance(dt, flight.vx, flight.vy, false);
		body.tilt = flight.tilt;
		body.squash = flight.squash;
		trace(flight, stage);
		draw(flight, stage);
		frame = requestAnimationFrame(animate);
	}

	function down(event: PointerEvent) {
		if (hand || !event.isPrimary || event.button !== 0 || hooks.disabled?.()) return;
		figure = hooks.figure();
		if (!figure) return;
		const rect = figure.getBoundingClientRect();
		const from = { x: event.clientX, y: event.clientY };
		const point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
		dragged = !!flight;
		cancelAnimationFrame(frame);
		if (flight) {
			// Preserve the visible pose and let the hand absorb the impulse.
			body.catch(flight.vx, flight.vy);
			point.x -= body.x;
			point.y -= body.y;
			flight = undefined;
			anticipate();
		} else {
			body = new Jelly();
			const path = figure.querySelector<SVGPathElement>('.shape.contour');
			if (path?.ownerSVGElement) {
				body.outline(path.getBBox(), Number(path.getAttribute('stroke-width')), path.ownerSVGElement.viewBox.baseVal.width);
			}
			invalidate();
		}
		hand = { id: event.pointerId, from, offset: { x: point.x - from.x, y: point.y - from.y },
			samples: [{ ...point, time: event.timeStamp }] };
		if (dragged) {
			lift(event);
			held = point;
			show.ask();
		}
	}

	function lift(event: PointerEvent) {
		dragged = true;
		seat.setPointerCapture(event.pointerId);
		row.setAttribute('data-flying', '');
		hooks.onflight(true);
		figure!.style.transformOrigin = 'center';
		ink();
		last = performance.now();
		if (reduced.matches) return;
		shaking = new Shaking();
		lifted = event.timeStamp;
		shed = false;
		say('hold', .3);
		drip();
	}

	function move(event: PointerEvent) {
		if (!hand || event.pointerId !== hand.id) return;
		if (hooks.disabled?.()) return reset();
		if (!dragged) {
			if (Math.hypot(event.clientX - hand.from.x, event.clientY - hand.from.y) < 4) return;
			lift(event);
		}
		// Keep the hand velocity even when the figure reaches a wall first.
		const stage = (fresh ??= measure());
		const sample = {
			x: event.clientX + hand.offset.x,
			y: event.clientY + hand.offset.y,
			time: event.timeStamp
		};
		const samples = hand.samples;
		samples.push(sample);
		while (sample.time - samples[0].time > 100) samples.shift();
		bounds = stage;
		held = heldAt(sample, stage);
		show.ask();
		if (reduced.matches) return;
		if (!previous && samples.length === 2) trace(heldAt(samples[0], stage), stage);
		const shaken = shaking?.move(sample, fling);
		trace(held, stage);
		if (shaken !== undefined) say('shake', shaken);
		const v = shaking?.speed;
		if (v && !shed && !previous && sample.time - lifted < 500 && performance.now() - tugged > spent) {
			const speed = Math.hypot(v.x, v.y);
			if (speed > 950 && held.y < stage.perch - stage.radius) {
				shed = true;
				marks.drip(held.x, held.y + stage.radius * .6, tint, { x: v.x * .1, y: v.y * .08 });
			}
		}
	}

	function fling(count: number, direction: Point) {
		if (!held || !bounds) return;
		tugged = performance.now();
		const lead = bounds.radius * .7 / Math.hypot(direction.x, direction.y);
		marks.fling(held.x + direction.x * lead, held.y + direction.y * lead, tint, count, direction);
	}

	function release(event: PointerEvent) {
		if (!hand || event.pointerId !== hand.id) return;
		if (!dragged || hooks.disabled?.()) return reset();
		if (event.type === 'pointerup') move(event);
		const samples = hand.samples;
		show.drop();
		fresh = undefined;
		hand = undefined;
		settle();
		const stage = measure();
		const end = samples[samples.length - 1];
		const point = heldAt(end, stage);
		if (event.type !== 'pointerup' || reduced.matches) return land(point, stage);
		const speed = launch(velocity(samples), stage);
		figure?.style.removeProperty('--skin-light');
		// A slight downward drift while repositioning along the edge should
		// still let the miniature land on the input.
		if (point.y > stage.perch && point.y - stage.perch <= 6 && speed.y === 0)
			point.y = stage.perch;
		lastHit = -Infinity;
		const force = Math.min(1, Math.hypot(speed.x, speed.y) / 2800);
		if (force > .08) say('launch', force);
		flight = new Flight(point, speed, impact);
		flight.grip(contact(point, stage)?.surface);
		flight.tilt = body.tilt;
		flight.squash = body.squash;
		anticipate(flight.aim(stage));
		last = performance.now();
		frame = requestAnimationFrame(animate);
	}

	const listeners = new AbortController();
	const { signal } = listeners;
	const sizes = new ResizeObserver(invalidate);
	sizes.observe(seat);
	sizes.observe(row);
	const header = document.querySelector('header');
	if (header) sizes.observe(header);
	window.addEventListener('resize', invalidate, { signal });
	window.visualViewport?.addEventListener('resize', invalidate, { signal });
	window.visualViewport?.addEventListener('scroll', invalidate, { signal });
	reduced.addEventListener('change', () => {
		if (!reduced.matches) return;
		marks.clear();
		if (flight && bounds) land(flight, bounds);
		else reset();
	}, { signal });
	seat.addEventListener('pointerdown', down, { signal });
	// Fired by the avatar timeline at the flash, even on a slow frame.
	seat.addEventListener('bot-burst', () => {
		if (reduced.matches) return;
		ink();
		marks.burst(bump.burst(), tint);
	}, { signal });
	// Listen outside the seat too, until the pointer moves far enough to capture.
	window.addEventListener('pointermove', move, { signal });
	window.addEventListener('pointerup', release, { signal });
	window.addEventListener('pointercancel', release, { signal });
	seat.addEventListener('lostpointercapture', event => {
		// Touch implicitly captures the SVG under the finger. Its loss bubbles
		// here when the seat takes over, while the drag is still in progress.
		if (event.target === seat) release(event);
	}, { signal });
	seat.addEventListener('mousedown', event => event.preventDefault(), { signal });
	seat.addEventListener('click', event => {
		if (dragged && !hooks.disabled?.()) event.stopPropagation();
	}, { capture: true, signal });
	window.addEventListener('blur', reset, { signal });
	return { clearRail: marks.clearRail, destroy() { leave?.(); spring?.cancel(); listeners.abort(); sizes.disconnect(); reset(); marks.clear(); bump.destroy(); } };
}

// Use layout height, independent of the compression animation on impact.
export function tabOf(edge: HTMLElement) {
	const box = edge.getBoundingClientRect();
	const round = parseFloat(getComputedStyle(edge).borderTopLeftRadius) || 0;
	return { left: box.left, right: box.right, height: edge.offsetHeight - 1, round };
}
