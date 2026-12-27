import { fragmentAt, scatter, type Spot } from './burst.ts';
import { bloom } from './bloom.ts';
import type { Pop } from './inkPlay.ts';
import { drawBridge, glint, neck, normal, threadSize, type Bridge, type Glint } from './rebound.ts';
import type { bumper } from './bump.ts';
import type { scenery } from './stage.ts';
import type { Overhang, Strike } from './obstacles.ts';
import { InkLine, maxLife, spacing } from './ink.ts';
import { advance, dabAt, dabs, fuse, gravity, type Drop, type Landing } from './drops.ts';
import { dries, lies, lying, pacer, ParticleBudget, smooth } from './drying.ts';
import { clamp, type Contact, type Impact, type Ledge, type Point, type Stage, type Surface } from './flight.ts';
import { panelInk } from './panelInk.ts';
import { blank, drainStart, growth, lastDrop, onTab, paintFilm, patch, railHeight as height, releaseAt, runoff, runoffBead, runoffWait, scrap, sheet, sized, spray } from './paint.ts';

export { lies, lying, patch };

const random = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
// No more drops than so many are in the air at once; and with nothing left to show, what was drawn on is kept so
// long, for what comes next, and then let go of.
const most = 180;
const linger = 6000;

export type Bead = { x: number; y: number; vx: number; vy: number; r: number; delay: number };

/**
 * Where a bead is, and how fast it falls, so long after it was let go, with nothing in its way: nothing, before it
 * is. It is the path the drops in the air are moved along, frame by frame.
 */
export function beadAt(bead: Bead, age: number) {
	const t = (age - bead.delay) / 1000;
	if (t < 0) return;
	return { x: bead.x + bead.vx * t, y: bead.y + bead.vy * t + (gravity * t * t) / 2, vy: bead.vy + gravity * t };
}

// What it leaves where it slides is no longer than so many points, one every few pixels.
const every = 4;

/**
 * Which of a pool's points a place along it is at: the first within 5 of it, or -1. They are one every few pixels
 * the way it went, so only those about the place are looked at.
 */
export function nearest(points: { along: number }[], along: number, way: number) {
	const from = Math.max(0, Math.floor((way * (along - points[0].along) - 5) / every) - 1);
	const to = Math.min(points.length, from + 5);
	for (let nth = from; nth < to; nth++) if (Math.abs(points[nth].along - along) < 5) return nth;
	return -1;
}

// The rail moves with its form. Airborne drops and wall ink stay in screen coordinates.
type Feedback = {
	bead: (now: number, radius: number, speed: number) => void;
	peel: (now: number, nx: number, ny: number, wet: number) => void;
};

export function splashes(row: HTMLElement, scene: ReturnType<typeof scenery>,
	controls: Pick<ReturnType<typeof bumper>, 'hit' | 'button'>, feedback?: Feedback) {
	const { roof, place, ledge, shelf, blocks } = scene;
	// Share the figure's stacking context. Thick wall ink must never hide
	// the visor, including when the chat is between two open panels.
	const host = row.closest('main') ?? document.body;
	const budget = new ParticleBudget();
	let spare: ReturnType<typeof setTimeout> | undefined;
	let watching = false;
	const panels = new Map<Overhang, ReturnType<typeof panelInk>>();
	const busy = () => falling.length || dabbed.length || spills.length || lumps.size || runs.size || panels.size || fragments.length || flash || bridge || core;

	/** A loop has nothing more to draw: if none has, it is all cleared away before long. */
	function rest() {
		if (spare === undefined && !busy()) spare = setTimeout(clear, linger);
	}

	/** Something is about to be shown: nothing is cleared away, and the page is watched for a change of size. */
	function stir() {
		clearTimeout(spare);
		spare = undefined;
		if (!watching) window.addEventListener('resize', resized);
		watching = true;
	}

	// All ejecta use the same collision solver, including spray from impacts.
	let fragments: ReturnType<typeof scatter> = [];
	let flash: Glint | undefined;
	let burstAt = 0;
	let core: ReturnType<typeof bloom>;
	const fragment = { x: 0, y: 0, scale: 1 };
	const falling: (Drop & { release: number })[] = [];
	const dabbed: (Landing & { r: number; tint: string; born: number })[] = [];
	const dirty: number[] = [];
	const sky = spray(host, roof);
	let rained = 0;

	const raining = pacer((now) => {
		const age = Math.max(0, now - burstAt);
		if (core && !core.paint(age)) {
			core.close();
			core = undefined;
		}
		// A bead can hang on a wall for almost a second. Wait for its release
		// without allocating a screen-sized canvas or measuring the composer.
		if (falling.length && !dabbed.length && !fragments.length && !flash && !core) {
			let next = Infinity;
			for (const drop of falling) next = Math.min(next, drop.release);
			if (next > now) {
				if (dirty.length) sky.rest();
				dirty.length = 0;
				return next;
			}
		}
		// They move by the time that has really passed since they last did, whatever the screen's rate; a frame that
		// was long in coming, as when the page was hidden, counts for no more than a slow one.
		budget.sample(now);
		const dt = clamp((now - rained) / 1000, 0, 0.05);
		rained = now;
		if (falling.length) {
			const box = place();
			const tab = ledge();
			const walls = {
				left: box.left, right: box.right, top: box.bottom, bottom: box.bottom + shelf().height,
				floor: innerHeight, tab, blocks: blocks(), button: controls.button(),
				film: runs.size ? thickness : undefined, panel: panels.size ? wetPanel : undefined,
				view: { left: 0, right: innerWidth, ceiling: roof() }
			};
			for (const drop of falling) {
				// Only the part of this frame after release contributes to motion.
				drop.wait = Math.max(0, dt + (drop.release - now) / 1000);
				const hit = advance(drop, dt, walls);
				if (!hit) continue;
				const hard = Math.min(1, hit.speed / 1350);
				const span = Math.max(5, drop.r * (2.5 + hard));
				const rise = drop.r * (1.08 + hard * .5);
				if (hit.on === 'button' || hit.shoulder) {
					controls.hit(hit.shoulder ? 'tab' : 'button', hit.x, hit.y, hard);
				} else if (hit.on === 'top' || hit.on === 'tab') {
					const raised = hit.on === 'tab';
					const line = film('perch', height - (raised && tab ? tab.height : 0), drop.tint, tab, raised);
					line.impact(hit.x - box.left, span, rise, drop.vx / 1500, now);
					if (raised) controls.hit('tab', hit.x, hit.y, hard * .6);
					drying.wake();
				} else if (hit.on === 'panel' && hit.obstacle) {
					dab(hit.obstacle, drop.r, drop.tint);
				} else if (hit.on === 'left' || hit.on === 'right') {
					dabbed.push({ ...hit, r: drop.r, tint: drop.tint, born: now });
				} else if (hit.on !== 'panel') {
					const surface = hit.on === 'west' ? 'left' : hit.on === 'east' ? 'right' : hit.on;
					const vertical = surface === 'left' || surface === 'right';
					const at = surface === 'left' ? 0 : surface === 'right' ? innerWidth : surface === 'ceiling' ? roof() : innerHeight;
					film(surface, at, drop.tint).impact(vertical ? hit.y : hit.x, span, rise, (vertical ? drop.vy : drop.vx) / 1500, now);
					drying.wake();
				}
				if (hit.on === 'top' || hit.on === 'tab' || hit.on === 'floor') feedback?.bead(now, drop.r, hit.speed);
				drop.r = 0;
			}
			fuse(falling, dt);
			let kept = 0;
			for (const drop of falling) if (drop.r) falling[kept++] = drop;
			falling.length = kept;
		}
		const ctx = falling.length || dabbed.length || fragments.length || flash ? sky.open(falling, dabbed, flash, !!fragments.length) : undefined;
		if (!ctx) {
			flash = undefined;
			fragments.length = falling.length = dabbed.length = dirty.length = 0;
			sky.rest();
			if (core) return now;
			rest();
			return Infinity;
		}
		for (let nth = 0; nth < dirty.length; nth += 4) ctx.clearRect(dirty[nth], dirty[nth + 1], dirty[nth + 2], dirty[nth + 3]);
		dirty.length = 0;
		let sprayTint: string | undefined;
		for (const drop of falling) {
			if (drop.wait > 0) continue;
			// Overlapping drops of the same ink share one silhouette.
			if (drop.tint !== sprayTint) {
				if (sprayTint !== undefined) ctx.fill();
				ctx.globalAlpha = .9;
				ctx.fillStyle = sprayTint = drop.tint;
				ctx.beginPath();
			}
			// It stretches along its way as it gathers speed.
			let stretch = 1 + Math.min(1.25, Math.hypot(drop.vx, drop.vy) / 900);
			let angle = Math.atan2(drop.vy, drop.vx);
			if (drop.join) {
				const { age, weight } = drop.join;
				const pulse = weight * (1 - age) ** 2;
				const turn = drop.join.angle - angle;
				angle += (turn - Math.round(turn / Math.PI) * Math.PI) * pulse;
				stretch += pulse * (1 + .54 * Math.cos(9 * age) - stretch);
			}
			const long = drop.r * stretch, across = drop.r / Math.sqrt(stretch);
			ctx.moveTo(drop.x, drop.y);
			ctx.ellipse(drop.x, drop.y, long, across, angle, 0, Math.PI * 2);
			const reach = Math.max(long, across) + 2;
			dirty.push(drop.x - reach, drop.y - reach, 2 * reach, 2 * reach);
		}
		if (sprayTint !== undefined) ctx.fill();
		if (fragments.length) {
			let active = 0;
			let tint: string | undefined;
			ctx.globalAlpha = 1;
			for (const piece of fragments) {
				if (age >= piece.life) continue;
				fragments[active++] = piece;
				const { x, y, scale } = fragmentAt(piece, age, fragment);
				const r = piece.r * scale;
				if (r < .14) continue;
				if (piece.tint !== tint) {
					if (tint !== undefined) ctx.fill();
					ctx.fillStyle = tint = piece.tint;
					ctx.beginPath();
				}
				const stretch = 1 + .8 * Math.max(0, 1 - Math.abs(age - piece.delay - 35) / 140);
				ctx.moveTo(x, y);
				ctx.ellipse(x, y, r * stretch, r, piece.angle, 0, Math.PI * 2);
				dirty.push(x - 2 * r - 1, y - 2 * r - 1, 4 * r + 2, 4 * r + 2);
			}
			if (tint !== undefined) ctx.fill();
			fragments.length = active;
		}
		let left = 0;
		for (const dab of dabbed) {
			const age = now - dab.born;
			if (age >= dabs) continue;
			dabbed[left++] = dab;
			const { size, alpha } = dabAt(age);
			// The harder it landed the wider and flatter it lies: half a bead, its flat side on what stopped it.
			const hard = Math.min(1, dab.speed / 1400);
			const wide = dab.r * (1.5 + hard) * size;
			const high = dab.r * (0.95 - 0.35 * hard) * size;
			const upright = dab.on === 'left' || dab.on === 'right';
			const normal = dab.obstacle;
			// On a side of the box it slips down a little while it lasts.
			const y = dab.y + (upright || (normal && !normal.ny) ? dab.r * 2 * (1 - (1 - age / dabs) ** 2) : 0);
			const from = dab.on === 'left' ? Math.PI / 2 : upright ? -Math.PI / 2 : Math.PI;
			ctx.fillStyle = dab.tint;
			ctx.globalAlpha = 0.9 * alpha;
			ctx.beginPath();
			if (normal) ctx.ellipse(dab.x, y, wide, high, Math.atan2(-normal.nx, normal.ny), 0, Math.PI);
			else ctx.ellipse(dab.x, y, upright ? high : wide, upright ? wide : high, 0, from, from + Math.PI);
			ctx.fill();
			dirty.push(dab.x - wide - 2, y - wide - 2, 2 * wide + 4, 2 * wide + 4);
		}
		dabbed.length = left;
		if (flash && !glint(ctx, flash, now, dirty)) flash = undefined;
		return now;
	});

	function sparkle(hit: Impact, tint: string) {
		const { nx, ny } = normal(hit, ledge()?.right);
		flash = { x: hit.x, y: hit.y, nx, ny, tint, born: performance.now() };
		stir();
		raining.wake();
	}

	function dab(obstacle: Strike, r: number, tint: string, previous?: Strike, corner = false) {
		if (obstacle.block) {
			stir();
			const root = obstacle.block.parent ?? obstacle.block;
			let panel = panels.get(root);
			if (!panel || panel.tint !== tint) {
				panel?.close();
				panel = panelInk(root, blocks(), roof(), host, tint);
				panels.set(root, panel);
			}
			const now = performance.now();
			panel.dab(obstacle, r, now, previous);
			if (corner && panel.squeeze(obstacle, now)) {
				film('ceiling', roof(), tint).impact(obstacle.x + obstacle.nx * 9, 15, 9, -.35 * obstacle.nx, now);
			}
			drying.wake();
			return;
		}
		if (dabbed.length >= budget.count(48)) return;
		stir();
		dabbed.push({ x: obstacle.x, y: obstacle.y, speed: 850, on: 'panel', obstacle, r, tint, born: performance.now() });
		raining.wake();
	}

	/** Lets one drop go there, going so fast, after so long in milliseconds: unless there are too many in the air. */
	function shed(x: number, y: number, vx: number, vy: number, r: number, wait: number, tint: string) {
		if (falling.length >= budget.count(most)) return;
		stir();
		const now = performance.now();
		if (!falling.length && !dabbed.length) rained = now;
		falling.push({ x, y, vx, vy, r, wait: 0, release: now + wait, tint });
		raining.wake();
	}

	/** A single heavy bead separates from a lifted body. Shake spray uses fling. */
	function drip(x: number, y: number, tint: string, push = { x: 0, y: 0 }) {
		shed(x + random(-3, 3), y, clamp(push.x, -105, 105) + random(-8, 8),
			clamp(push.y, -90, 0), random(2.4, 3.6), 0, tint);
	}

	/**
	 * Throws so many beads off a point of the page the way it was going (`way`, in pixels a second): what was on it
	 * keeps on as it went when it is jerked back, each a little to one side or the other and none as fast as it was.
	 */
	function fling(x: number, y: number, tint: string, count: number, way: Point) {
		const speed = Math.min(1500, Math.hypot(way.x, way.y));
		if (!speed) return;
		const heading = Math.atan2(way.y, way.x);
		count = budget.count(count);
		for (let nth = 0; nth < count; nth++) {
			const turn = heading + random(-.34, .34) + random(-.1, .1);
			const fast = speed * random(.3, .8);
			// The fastest of them are the smallest.
			shed(x + random(-4, 4), y + random(-4, 4), Math.cos(turn) * fast, Math.sin(turn) * fast, random(1.3, 3.4) * (fast > 650 ? .8 : 1), random(0, 45), tint);
		}
	}

	// What runs off an end of the box: a film of it round the corner and down the side, with a bead at its end that
	// lets go and falls. Each has a small surface of its own at that corner, there while it runs.
	type Flow = { start: number; lasts: number; load: number; drained: boolean };
	type Spill = Flow & {
		key: string; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
		round: number; far: number; tint: string; raised: boolean; released: boolean;
		inlet: number; at: () => Point; paintAt: number; previous?: Flow;
	};
	const spills: Spill[] = [];

	function pour(stream: Spill, flow: Flow, now: number, pool: number) {
		const age = now - flow.start;
		const drain = Math.max(0, (age / flow.lasts - drainStart) / (1 - drainStart));
		runoff(stream.ctx, stream.round, stream.far, age, flow.load, drain, stream.raised, pool, stream.inlet);
		if (stream.raised || flow.drained || drain < lastDrop) return;
		flow.drained = true;
		// Transfer the tip to the ordinary droplet solver exactly once.
		// A suspended tab must not replay an old detachment.
		if ((drain - lastDrop) * (1 - drainStart) * flow.lasts >= 160) return;
		const tip = stream.at();
		const { slide, vy } = releaseAt(flow.load, flow.lasts);
		shed(tip.x, tip.y + slide, stream.key === 'box-left' ? -12 : 12, vy, runoffBead(flow.load), 0, stream.tint);
	}

	const spilling = pacer((now) => {
		let next = Infinity;
		for (let nth = spills.length - 1; nth >= 0; nth--) {
			const stream = spills[nth];
			const { ctx, round, far, tint } = stream;
			const age = now - stream.start;
			if (age >= stream.lasts) {
				scrap(stream.canvas);
				spills.splice(nth, 1);
				continue;
			}
			if (stream.paintAt > now) {
				next = Math.min(next, stream.paintAt);
				continue;
			}
			ctx.clearRect(-12, -12, round + 40, round + far + 40);
			const rail = stream.key === 'tab-left' && runs.get('perch')?.ink;
			const pool = rail ? rail.heightAt(rail.end - 10) : 0;
			if (stream.previous) {
				if (age >= growth || now >= stream.previous.start + stream.previous.lasts) stream.previous = undefined;
				else pour(stream, stream.previous, now, pool);
			}
			pour(stream, stream, now, pool);
			if (!stream.released && age >= (stream.raised ? 490 : 880)) {
				stream.released = true;
				if (stream.raised) {
					// A short shoulder meets the wet rail before its bead
					// can pinch off. Pool at the foot, without a free fall.
					const tab = ledge();
					if (tab && stream.key === 'tab-left') {
						const ink = film('perch', height, tint, tab);
						ink.impact(ink.end - 7, 14 + 7 * stream.load, 5 + 4 * stream.load, -.6, now);
						drying.wake();
					} else if (tab) spill('right', 5 + 7 * stream.load, tint);
				} else {
					const tip = stream.at();
					shed(tip.x, tip.y, 0, 0, 1.9 + stream.load, 0, tint);
				}
			}
			stream.paintAt = now + runoffWait(age, stream.lasts, stream.raised, stream.key === 'tab-left');
			next = Math.min(next, stream.paintAt);
		}
		if (next === Infinity) rest();
		return next;
	});

	/** Has so much of it run off that end of the box, the more the further down its side. */
	function spill(end: 'left' | 'right', much: number, tint: string, tab?: { ink: InkLine; round: number; rise: number }) {
		const key = (tab ? 'tab-' : 'box-') + end;
		const existing = spills.find(spill => spill.key === key);
		const load = clamp(much / 20, .18, 1);
		const now = performance.now();
		const lasts = Math.min(5400, 3200 + much * 20);
		if (existing) {
			const age = now - existing.start;
			if (age > existing.lasts * drainStart) {
				// A fresh pass runs over the receding ends. Leave them in
				// place until the new stream reaches them on the same canvas.
				const { start, lasts: life, load: old, drained } = existing;
				existing.previous = { start, lasts: life, load: old, drained };
				existing.start = now;
				existing.lasts = lasts;
				existing.load = load;
				existing.drained = existing.released = false;
			} else {
				existing.lasts = Math.min(maxLife, Math.max(existing.lasts, age + 2600));
				// Extending a still ribbon can only postpone its next change.
				if (load <= existing.load && key !== 'tab-left') return;
				existing.load = Math.max(load, existing.load);
			}
			existing.paintAt = 0;
			spilling.wake();
			return;
		}
		const round = tab?.round ?? shelf().round;
		const rise = tab?.rise ?? 0;
		const inset = tab ? (end === 'left' ? tab.ink.start : row.clientWidth - tab.ink.end) - round : 0;
		// CRM: nuestro campo es casi una píldora. Por el lado solo baja mientras sea recto: más abajo se saldría de él.
		const flat = Math.max(2, (shelf().height || 68) - 2 * round);
		const far = tab ? Math.max(0, rise - round) : Math.min(flat, clamp(7 + much * .9, 6, 34));
		const button = tab && scene.edge?.();
		const canvas = blank('spill', {
			position: 'absolute', zIndex: button ? '-1' : '0',
			top: button ? -(12 + button.clientTop) + 'px' : 'calc(100% - ' + (12 + rise) + 'px)',
			[end]: (button ? -button.clientLeft - 12 : inset - 12) + 'px',
			transform: end === 'right' ? 'scaleX(-1)' : 'none'
		});
		const dpi = sized(canvas, round + 32, round + far + 28);
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpi, 0, 0, dpi, 12 * dpi, 12 * dpi);
		stir();
		(button ?? row).append(canvas);
		const at = () => {
			const box = place();
			return { x: end === 'left' ? box.left + inset - 1.3 : box.right - inset + 1.3, y: box.bottom - rise + round + far + 2 };
		};
		const step = !tab && end === 'right' && ledge();
		const inlet = step ? clamp(place().right - step.right - round + 1, 1, 14) : 14;
		ctx.globalAlpha = .96;
		ctx.fillStyle = tint;
		spills.push({ key, canvas, ctx, start: now, lasts, paintAt: 0,
			round, far, load, tint, raised: !!tab, released: false, drained: false, inlet, at });
		spilling.wake();
	}

	// What gathers where two edges of the page meet: hit near a corner, it does not lie along one edge and stop at
	// the other, it piles up in the corner, a lump of it with a foot along each edge, and draws back with the rest.
	const lumps = new Map<string, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; start: number; lasts: number; size: number; tint: string }>();
	const corner = 84;
	const upper = [-Infinity, -Infinity];

	const lumping = pacer((now) => {
		let next = Infinity;
		for (const [key, lump] of lumps) {
			const { ctx, tint } = lump;
			const age = now - lump.start;
			if (age >= lump.lasts) {
				scrap(lump.canvas);
				lumps.delete(key);
				continue;
			}
			// Grown and come to rest, it stays as it is until it starts to draw back.
			next = Math.min(next, age > 420 ? Math.max(now, lump.start + 0.62 * lump.lasts) : now);
			const progress = age / lump.lasts;
			const grown = 1 - (1 - clamp(age / 150, 0, 1)) ** 3;
			const wobble = 1 + 0.09 * Math.sin(age / 48) * (1 - clamp(age / 420, 0, 1));
			const retract = smooth((progress - 0.62) / 0.38);
			const r = lump.size * grown * wobble * (1 - 0.94 * retract);
			const foot = r * (1.7 - 0.5 * retract);
			ctx.clearRect(0, 0, corner, corner);
			ctx.fillStyle = tint;
			ctx.globalAlpha = .93 * (1 - smooth((progress - .94) / .06));
			ctx.beginPath();
			ctx.moveTo(0, 0);
			ctx.lineTo(foot, 0);
			ctx.bezierCurveTo(foot * 0.7, r * 0.05, r * 0.8, r * 0.28, r * 0.64, r * 0.64);
			ctx.bezierCurveTo(r * 0.28, r * 0.8, r * 0.05, foot * 0.7, 0, foot);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = 'white';
			ctx.globalAlpha *= 0.5;
			ctx.beginPath();
			ctx.ellipse(r * 0.4, r * 0.47, r * 0.13, r * 0.06, -Math.PI / 4, 0, Math.PI * 2);
			ctx.fill();
		}
		if (next === Infinity) rest();
		return next;
	});

	/**
	 * Piles it up in that corner of the page, as large as it was hit hard, for as long as what lies beside it. Over
	 * what was there already, there is more of it; `more` unsaid, as when it only goes on being rubbed into it, it is
	 * the same lump for longer.
	 */
	function lump(right: boolean, low: boolean, force: number, lasts: number, tint: string, more = true) {
		if (!low) {
			// The two connected films drain together. A separate corner
			// decoration would stay behind after the ceiling was empty.
			const now = performance.now();
			const side = right ? 1 : 0;
			if (!more && now - upper[side] < 220) return;
			upper[side] = now;
			const top = roof(), x = right ? innerWidth : 0;
			const size = 6 + force * 7;
			film('ceiling', top, tint).impact(x, 25, size, right ? -1 : 1, now);
			film(right ? 'right' : 'left', x, tint).impact(top, 29, size, .6, now);
			drying.wake();
			return;
		}
		const key = right ? 'rb' : 'lb';
		const size = 11 + 17 * force;
		const now = performance.now();
		const there = lumps.get(key);
		if (there) {
			const left = there.lasts - (now - there.start);
			// As it stands, grown, and with as long to go as the longer of what it had left and what it is given.
			const add = more || now - there.start > 420;
			there.size = Math.min(42, Math.max(there.size, size) + (add ? random(1, 3) : 0));
			there.lasts = Math.min(maxLife, 150 + Math.max(lasts, left) + (add ? random(800, 1500) : 0));
			there.start = now - 150;
			there.tint = tint;
			lumping.wake();
			return;
		}
		const canvas = blank('corner', {
			position: 'fixed', zIndex: '3',
			[right ? 'right' : 'left']: '-1px', bottom: '-1px',
			transform: `scale(${right ? -1 : 1},-1)`
		});
		const dpi = sized(canvas, corner, corner);
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
		stir();
		host.append(canvas);
		lumps.set(key, { canvas, ctx, start: now, lasts, size, tint });
		lumping.wake();
	}

	// Draw each edge as one wet profile. Changes on one level cannot wet the
	// other, even where the question tab and the composer share an x position.
	const runs = new Map<string, {
		surface: Surface; at: number; tint: string; ink: InkLine;
		round: number; blocked: boolean; left: number; right: number;
	}>();
	const trace = {
		left: sheet('trail', host, 'left'), right: sheet('trail', host, 'right'),
		ceiling: sheet('trail', host, 'ceiling'), floor: sheet('trail', host, 'floor')
	};
	const strip = sheet('rail', row);
	let upperFilm: CanvasRenderingContext2D | undefined;
	function releaseTab() {
		if (upperFilm) scrap(upperFilm.canvas);
		upperFilm = undefined;
	}
	const drawn: { key: string; ctx: CanvasRenderingContext2D; rect: ReturnType<typeof patch> }[] = [];
	let movedSeat = false;

	function wetPanel(hit: Strike) {
		const block = hit.block;
		return block ? panels.get(block.parent ?? block)?.height(hit) ?? 0 : 0;
	}

	function thickness(surface: Surface, along: number, raised = false) {
		return runs.get(raised ? 'tab' : surface)?.ink.heightAt(along) ?? 0;
	}

	function depth(surface: Surface, along: number, raised: boolean, obstacle?: Strike) {
		if (!obstacle) return runs.get(raised ? 'tab' : surface)?.ink.depthAt(along) ?? 0;
		const root = obstacle.block?.parent ?? obstacle.block;
		return root ? panels.get(root)?.depth(obstacle) ?? 0 : 0;
	}

	// A small local sheet follows the same frame as the body. Holding still
	// leaves no independent animation loop running for a strand of ink.
	let bridge: Bridge | undefined;
	let thread: HTMLCanvasElement | undefined;
	let threadCtx: CanvasRenderingContext2D | null = null;
	function under({ surface, along, at, obstacle }: Contact, stage: Stage) {
		const rail = surface === 'perch';
		return depth(surface, rail ? along - stage.boxLeft : along, rail && at < place().bottom - 2, obstacle);
	}
	function lift(touch: Contact, stage: Stage, tint: string) {
		const { along, at, obstacle } = touch;
		const wet = under(touch, stage);
		if (wet < 1.2) return;
		const { nx, ny } = normal(touch);
		const x = obstacle?.x ?? (nx ? at : along);
		const y = obstacle?.y ?? (nx ? along : at);
		bridge = { x, y, nx, ny, tint, depth: Math.min(14, wet), born: performance.now() };
	}
	function detach() {
		if (!bridge) return;
		bridge = undefined;
		thread?.remove();
		rest();
	}
	function stretch(x: number, y: number) {
		if (!bridge) return false;
		const now = performance.now();
		const shape = neck(bridge, x, y, now);
		if (!shape) {
			if (thread?.isConnected) feedback?.peel(now, bridge.nx, bridge.ny, Math.min(1, bridge.depth / 12));
			detach();
			return false;
		}
		const { width, height } = threadSize;
		if (!thread) {
			thread = blank('neck', { position: 'fixed', top: '-1px', left: -width / 2 + 'px',
				transformOrigin: '50% 1px', zIndex: '3' });
			const dpi = sized(thread, width, height);
			threadCtx = thread.getContext('2d');
			threadCtx?.setTransform(dpi, 0, 0, dpi, width / 2 * dpi, dpi);
		}
		if (!threadCtx) { detach(); return false; }
		if (!thread.isConnected) {
			// Orient the small sheet once, at attachment. Only the
			// tapering neck changes as the hand pulls away.
			const { nx, ny, x, y } = bridge;
			thread.style.transform = `matrix(${ny},${-nx},${nx},${ny},${x},${y})`;
			host.append(thread);
		}
		threadCtx.clearRect(-width / 2, -1, width, height);
		drawBridge(threadCtx, bridge.tint, shape);
		return true;
	}

	function film(surface: Surface, at: number, tint: string, tab?: Ledge, raised = false) {
		const key = raised ? 'tab' : surface;
		const current = runs.get(key);
		if (current && current.at === at && current.tint === tint) return current.ink;
		if (current && surface !== 'perch') trace[surface].rest();
		const vertical = surface === 'left' || surface === 'right';
		let start = vertical ? roof() : 0;
		let end = vertical ? innerHeight : innerWidth;
		if (surface === 'perch') {
			const { round } = shelf();
			const { left, width: wide } = place();
			const inset = tab?.round ?? 7;
			start = raised && tab ? tab.left - left + inset : round;
			end = tab ? (raised ? tab.right - inset : tab.left) - left : wide - round;
			if (raised && tab) {
				const button = scene.edge?.();
				releaseTab();
				if (button) upperFilm = onTab(button, tab.left - left, at);
			}
		}
		const ink = new InkLine(start, end, Math.random, vertical ? 'wall' : surface === 'ceiling' ? 'ceiling' : 'flat');
		runs.set(key, { surface, at, tint, ink, round: tab?.round ?? 7, blocked: !!tab && !raised, left: 0, right: 0 });
		return ink;
	}

	let light = '1';
	function blend(depth: number) {
		const next = (1 - smooth(depth / 10)).toFixed(2);
		if (next === light) return;
		light = next;
		if (depth > 0) row.style.setProperty('--skin-light', next);
		else row.style.removeProperty('--skin-light');
	}
	const drying = pacer((now) => {
		let next = Infinity;
		for (const [root, panel] of panels) {
			if (panel.ink.paintAt <= now && !panel.paint(now, (x, y, r) => shed(x, y, 0, 28, r, 0, panel.tint))) {
				panel.close();
				panels.delete(root);
				continue;
			}
			next = Math.min(next, panel.ink.paintAt);
		}
		// Repaint both levels together only when they share a backing
		// canvas. The tab normally owns a small sheet on its spring.
		const rail = movedSeat || (runs.get('perch')?.ink.paintAt ?? Infinity) <= now
			|| (runs.get('tab')?.ink.paintAt ?? Infinity) <= now;
		const shared = rail && !upperFilm;
		movedSeat = false;
		let depth = 0;
		const seat = rail && !row.hasAttribute('data-flying')
			? row.querySelector<HTMLElement>('.seat')?.getBoundingClientRect() : undefined;
		const box = seat && place();
		let kept = 0;
		for (const mark of drawn) {
			if ((shared && (mark.key === 'perch' || mark.key === 'tab')) || (runs.get(mark.key)?.ink.paintAt ?? 0) <= now)
				mark.ctx.clearRect(...mark.rect);
			else drawn[kept++] = mark;
		}
		drawn.length = kept;
		for (const [key, run] of runs) {
			const { surface, at, ink, tint } = run;
			const due = (shared && surface === 'perch') || ink.paintAt <= now;
			const frame = due ? ink.sample(now,
				surface === 'ceiling' ? (cell, length, r) => {
					shed(ink.start + cell * spacing, at + length, 0, 28, r, 0, tint);
				} : undefined) : undefined;
			if (surface === 'perch' && seat && box && Math.abs(seat.bottom - box.bottom - at + height) < 4)
				depth = Math.max(depth, ink.coverAt(seat.left + seat.width / 2 - box.left));
			next = Math.min(next, ink.paintAt);
			if (!frame) continue;
			const { low, high, peak, leftFlow, rightFlow } = frame;
			if (high < low) {
				runs.delete(key);
				if (key === 'tab') releaseTab();
				if (surface !== 'perch') trace[surface].rest();
				continue;
			}
			// Only newly displaced liquid can release a bead. A pool at rest
			// or drying in place must not keep dripping on the lower rail.
			if (surface === 'perch') {
				const tab = key === 'tab' ? { ink, round: run.round, rise: height - at } : undefined;
				for (const side of ['left', 'right'] as const) {
					if (side === 'right' && run.blocked) continue;
					const flow = side === 'left' ? leftFlow : rightFlow;
					if (flow > run[side] + 4) {
						spill(side, flow, tint, tab);
						run[side] = flow;
					} else if (flow < run[side]) run[side] = flow;
				}
			}
			const ctx = surface !== 'perch' ? trace[surface].open(at) : key === 'tab' && upperFilm ? upperFilm : strip.open();
			if (!ctx || peak < .02) continue;
			drawn.push({ key, ctx, rect: paintFilm(ctx, ink, frame, surface, at, tint, key === 'tab') });
		}
		if (rail || !runs.size) blend(depth);
		if (rail && !runs.has('perch') && !runs.has('tab')) strip.rest();
		if (!runs.size) rest();
		return next;
	});

	// A thick pool can be grazed even while the body clears its support.
	// Use the bounds already measured by toss, without another layout read.
	function skim(x: number, y: number, point: Point, stage: Stage) {
		if (!runs.size && !panels.size) return;
		const now = performance.now();
		for (const panel of panels.values()) {
			if (panel.skim(x, y, point, stage.radius ?? 0, now)) drying.wake();
		}
		for (const [key, { ink, surface, at }] of runs) {
			const vertical = surface === 'left' || surface === 'right';
			const offset = surface === 'perch' ? stage.boxLeft : 0;
			const gap = key === 'left' ? point.x - stage.left : key === 'right' ? stage.right - point.x
				: key === 'ceiling' ? point.y - stage.top : key === 'floor' ? stage.bottom - point.y
				: stage.perch - (key === 'tab' ? stage.tab?.height ?? 0 : 0) - point.y;
			if (gap < 0 || gap > 26) continue;
			const from = vertical ? y : x - offset;
			const to = vertical ? point.y : point.x - offset;
			if (ink.skim(from, to, gap, now)) drying.wake();
		}
	}

	// A stationary press needs a contact patch before the first stroke.
	function press(surface: Surface, along: number, at: number, tint: string) {
		if (surface === 'perch') return;
		stir();
		film(surface, at, tint).impact(along, 13, 5, 0, performance.now());
		drying.wake();
	}

	let stainedAt = -Infinity;
	function trail(surface: Surface, from: number, to: number, at: number, tint: string, tab?: Ledge) {
		const distance = Math.abs(to - from);
		if (distance < 1.2) return;
		stir();
		const box = surface === 'perch' ? place() : undefined;
		const raised = !!(box && tab && at < box.bottom - 2);
		if (raised && Math.abs(to - stainedAt) > 22) {
			controls.hit('tab', to, at, .42);
			stainedAt = to;
		} else if (!raised) stainedAt = -Infinity;
		if (box) {
			from -= box.left;
			to -= box.left;
			at = height - (raised && tab ? tab.height : 0);
		}
		film(surface, at, tint, tab, raised).stroke(from, to, performance.now());
		drying.wake();
	}

	function leave(hit: Impact, radius: number, boxLeft: number, tint: string, tab?: Ledge, rise = 0) {
		stir();
		const { surface, force, slide, wet = 0 } = hit;
		const onBox = surface === 'perch';
		const smear = clamp(Math.abs(slide) / 2200, 0, 1);
		const shape = random(.86, 1.16);
		const mass = random(.9, 1.35);
		const span = Math.min(76, (14 + force * 27 + smear * 12 + wet * 10) * shape * mass ** .42);
		const high = Math.min(22, (4 + force * 12) * (1 - smear * .35) * (1 - wet * .34) * mass / shape);
		const vertical = surface === 'left' || surface === 'right';
		const x = onBox ? hit.x - boxLeft : hit.x + (surface === 'left' ? -radius : surface === 'right' ? radius : 0);
		const y = onBox ? -rise : hit.y + (surface === 'ceiling' ? -radius : surface === 'floor' ? radius : 0);
		const now = performance.now();
		const at = onBox ? height - rise : vertical ? x : y;
		const along = vertical ? y : x;
		const ink = film(surface, at, tint, tab, rise > 0);
		ink.impact(along, span, high, clamp(slide / 1900, -1, 1), now);
		drying.wake();
		const over = onBox ? { left: ink.start + span - x, right: x + span - ink.end } : undefined;
		if (rise) controls.hit('tab', hit.x, hit.y + radius - 1, force);
		// Eject along the contact normal, inheriting tangential momentum.
		// Their landings rejoin the wet profile without another spray.
		const count = budget.count(Math.round(5 * force * force + force * (1 + 3 * wet)));
		const sign = surface === 'right' || surface === 'ceiling' ? -1 : 1;
		const px = onBox ? hit.x : x, py = onBox ? place().bottom - rise : y;
		for (let i = 0; i < count; i++) {
			// Split the spray around the footprint. Broad wet lips eject
			// further out, and fast, small beads lead the heavier ones.
			const flank = i % 2 ? 1 : -1;
			const offset = flank * (3 + wet * 7 + random(0, 5));
			const speed = random(.42, 1);
			const out = sign * speed * (125 + 255 * force + 70 * wet);
			const along = flank * random(.24, 1) * (80 + 165 * force + 90 * wet) + clamp(slide * .17, -300, 300);
			const size = random(1.3, 2) + (1 - speed) * (1.6 + wet);
			const inset = sign * (size + 1);
			shed(px + (vertical ? inset : offset), py + (vertical ? offset : -inset),
				vertical ? out : along, vertical ? along : -out, size, i < 2 ? 0 : random(4, 36), tint);
		}
		const [wide, tall] = [window.innerWidth, window.innerHeight];
		// How near the place it hit is to where another edge of the page meets this one: near enough, and it piles up there.
		const reach = span + 14;
		if (over) {
			for (const side of ['left', 'right'] as const) {
				if (!rise && (side === 'left' || !tab) && over[side] > 2) spill(side, over[side] + 10 * force, tint);
			}
		} else if (surface === 'left' || surface === 'right') {
			if (tall - hit.y - radius < reach) lump(surface === 'right', true, force, dries, tint);
			else if (hit.y - radius - roof() < reach) lump(surface === 'right', false, force, dries, tint);
		} else {
			const low = surface === 'floor';
			if (hit.x - radius < reach) lump(false, low, force, dries, tint);
			else if (wide - hit.x - radius < reach) lump(true, low, force, dries, tint);
		}
	}

	// A moved panel must not leave its film behind, even if it was dry
	// enough for the paint loop to be sleeping.
	function reflow() {
		if (!panels.size) return;
		const scene = blocks();
		for (const [root, panel] of panels) {
			if (scene.includes(root)) continue;
			const current = scene.find(b => !b.parent && panel.same(b, scene));
			panels.delete(root);
			if (current) panels.set(current, panel);
			else {
				panel.close();
				drying.wake();
			}
		}
	}

	function resetFilms() {
		releaseTab();
		for (const panel of panels.values()) panel.close();
		panels.clear();
		runs.clear();
	}
	// The supporting surface changed shape or disappeared. Wall ink is unaffected.
	function clearRail() {
		detach();
		releaseTab();
		blend(0);
		spilling.stop();
		for (const spill of spills) scrap(spill.canvas);
		spills.length = 0;
		runs.delete('perch');
		runs.delete('tab');
		strip.rest();
		if (watching) rest();
	}

	/**
	 * The page is another size: what lay against its edges lay where they were, so it draws back at once, and what
	 * was left along them is gone. What is still shown is drawn again, on surfaces as large as the page is now.
	 */
	function resized() {
		detach();
		// Side dabs were painted in viewport coordinates. Their supporting
		// controls have moved, while airborne beads can keep falling.
		dabbed.length = dirty.length = drawn.length = 0;
		resetFilms();
		blend(0);
		sky.close();
		strip.close();
		for (const edge of Object.values(trace)) edge.close();
		for (const loop of [raining, drying]) loop.wake();
	}

	/** Takes all of it away, and leaves nothing waiting: no frame, no timer, and nothing listening. */
	function clear(keepSpray = false) {
		blend(0);
		core?.close();
		core = undefined;
		flash = bridge = undefined;
		if (thread) scrap(thread);
		thread = undefined;
		threadCtx = null;
		clearTimeout(spare);
		spare = undefined;
		window.removeEventListener('resize', resized);
		watching = false;
		for (const loop of [raining, spilling, lumping, drying]) loop.stop();
		fragments.length = falling.length = dabbed.length = dirty.length = drawn.length = 0;
		resetFilms();
		if (keepSpray) sky.rest();
		else sky.close();
		for (const edge of Object.values(trace)) edge.close();
		strip.close();
		for (const one of spills) scrap(one.canvas);
		spills.length = 0;
		for (const one of lumps.values()) scrap(one.canvas);
		lumps.clear();
		upper.fill(-Infinity);
		stainedAt = -Infinity;
	}

	function burst(buttons: Point[], tint: string, figure?: HTMLElement, pop?: Pop) {
		const now = performance.now();
		const box = runs.size ? place() : undefined;
		const spots: Spot[] = buttons.map(point => ({ ...point, tint, depth: 6 }));
		for (const panel of panels.values()) panel.burst(spots, now);
		for (const { surface, at, ink, tint } of runs.values()) {
			const vertical = surface === 'left' || surface === 'right';
			const { low, high, levels } = ink.sample(now);
			for (const bead of ink.pendants.values()) {
				if (bead.radius > .35) spots.push({ x: ink.start + bead.at * spacing,
					y: at + bead.length, depth: bead.radius * 2, tint, surface });
			}
			for (let i = low; i <= high; i++) {
				const depth = levels[i];
				if (depth < .1) continue;
				const along = ink.start + spacing * i;
				const normal = at + depth * (surface === 'left' || surface === 'ceiling' ? .5 : -.5);
				const x = vertical ? normal : surface === 'perch' ? box!.left + along : along;
				const y = vertical ? along : surface === 'perch' ? box!.bottom - height + normal : normal;
				spots.push({ x, y, tint, depth, surface });
				i += 3;
			}
		}
		for (const [key, lump] of lumps) {
			const radius = lump.size / 2;
			spots.push({ x: key[0] === 'l' ? radius : innerWidth - radius,
				y: innerHeight - radius,
				depth: radius, tint: lump.tint, surface: 'floor' });
		}
		for (const spill of spills) spots.push({ ...spill.at(), depth: 4, tint: spill.tint });
		for (const dab of dabbed) spots.push({ x: dab.x, y: dab.y, depth: dab.r, tint: dab.tint });
		for (const drop of falling) if (now >= drop.release) spots.push({ x: drop.x, y: drop.y, depth: drop.r, tint: drop.tint });
		const bounds = pop?.duration ? figure?.getBoundingClientRect() : undefined;
		const origin = bounds && { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
		clear(!!spots.length);
		budget.sample(now);
		if (figure && pop && origin) core = bloom(figure, tint, pop, budget.limited, origin, roof());
		if (!spots.length && !core) return;
		fragments = scatter(spots, budget.count(core ? 132 : most), Math.random, pop, origin);
		burstAt = now;
		stir();
		raining.wake();
	}

	return {
		active: busy,
		depth, sparkle, lift, stretch, detach, reflow,
		tether: () => bridge,
		wetness: (touch: Contact, stage: Stage) => Math.min(1, under(touch, stage) / 12),
		placed: () => {
			if (!runs.has('perch') && !runs.has('tab')) return;
			movedSeat = true;
			drying.wake();
		},
		burst,
		dab,
		leave,
		clearRail,
		drip,
		fling,
		trail,
		press,
		skim,
		/** It is against both edges that meet in that corner: some of it is left there, with what it leaves along them. */
		corner: (right: boolean, low: boolean, tint: string) => lump(right, low, 0.45, dries, tint, false),
		clear
	};
}
