import { pace } from '../pace.ts';
import { glance, view } from './steady.ts';
import { fragmentAt, scatter, type Spot } from './burst.ts';
import type { bumper } from './bump.ts';
import { InkLine, maxLife, spacing } from './ink.ts';
import { advance, dabAt, dabs, fuse, gravity, type Drop, type Landing } from './drops.ts';
import { dries, lies, lying, pacer, ParticleBudget, smooth } from './drying.ts';
import { clamp, type Impact, type Ledge, type Point, type Stage, type Surface } from './flight.ts';

export { lies, lying };

const height = 72;
const joinAngle = Math.asin(.6);
const random = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
// No more drops than so many are in the air at once; and with nothing left to show, what was drawn on is kept so
// long, for what comes next, and then let go of.
const most = 180;
const linger = 6000;

/** A surface to draw on, of that kind, which takes no part in the page but to be seen. */
function blank(kind: string, style: Record<string, string>) {
	const canvas = document.createElement('canvas');
	canvas.setAttribute('aria-hidden', 'true');
	canvas.dataset.splash = kind;
	Object.assign(canvas.style, { pointerEvents: 'none' }, style);
	return canvas;
}

/** Makes it so large on the page, as fine as the screen is, and says how many of its own pixels one of the page's is. */
function sized(canvas: HTMLCanvasElement, wide: number, tall: number) {
	// CRM: en un equipo lento, la pintura algo menos nítida.
	const dpi = Math.min(pace.slow ? 1.25 : 2, window.devicePixelRatio || 1);
	canvas.width = Math.round(wide * dpi);
	canvas.height = Math.round(tall * dpi);
	Object.assign(canvas.style, { width: wide + 'px', height: tall + 'px' });
	return dpi;
}

/** Takes it away and gives back what it held at once, rather than whenever it is collected. */
function scrap(canvas: HTMLCanvasElement) {
	canvas.remove();
	canvas.width = canvas.height = 0;
}

/**
 * A surface over the whole page, as large as the page is whenever it is opened to draw on. At rest it is wiped and
 * off the page, and kept to be opened again; closed, it is gone.
 */
// CRM: el campo no cambia de ancho en mitad de un vuelo, salvo si cambia la ventana o se abre algo al lado.
const widths = new WeakMap<HTMLElement, ReturnType<typeof glance>>();
function railWide(rail: HTMLElement) {
	let seen = widths.get(rail);
	if (!seen) widths.set(rail, (seen = glance(rail)));
	return Math.round(seen.get().width);
}

function sheet(kind: string, rail?: HTMLElement) {
	let canvas: HTMLCanvasElement | undefined;
	let ctx: CanvasRenderingContext2D | null = null;
	let [wide, tall] = [0, 0];
	return {
		open() {
			canvas ??= blank(kind, rail ? { position: 'absolute', left: '0', bottom: '0' } : { position: 'fixed', inset: '0', zIndex: '3' });
			const w = rail ? railWide(rail) : view.wide;
			const h = rail ? height : view.tall;
			if (!ctx || wide !== w || tall !== h) {
				[wide, tall] = [w, h];
				// Made another size it is blank again, whatever was on it.
				const dpi = sized(canvas, wide, tall);
				ctx = canvas.getContext('2d');
				ctx?.setTransform(dpi, 0, 0, dpi, 0, 0);
			}
			if (ctx && !canvas.isConnected) (rail ?? document.body).append(canvas);
			return ctx ?? undefined;
		},
		rest() {
			ctx?.clearRect(0, 0, wide, tall);
			canvas?.remove();
		},
		close() {
			if (canvas) scrap(canvas);
			canvas = undefined;
			ctx = null;
		}
	};
}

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

/**
 * The part of the page a pool is drawn in, with room to spare, as [x, y, wide, tall]: along that edge from one end
 * of it to the other, and out from the edge as far as its highest.
 */
export function patch(surface: Surface, at: number, from: number, to: number, high: number): [number, number, number, number] {
	const low = Math.floor(Math.min(from, to)) - 14;
	const long = Math.ceil(Math.max(from, to)) + 14 - low;
	const deep = Math.ceil(high) + 6;
	const base = surface === 'left' || surface === 'ceiling' ? Math.floor(at) - 3 : Math.ceil(at) + 3 - deep;
	return surface === 'left' || surface === 'right' ? [base, low, deep, long] : [low, base, long, deep];
}

// The rail moves with its form. Airborne drops and wall ink stay in screen coordinates.
export function splashes(row: HTMLElement, roof: () => number = () => 0, ledge?: () => Ledge | undefined,
	controls?: Pick<ReturnType<typeof bumper>, 'hit' | 'button'>) {
	const budget = new ParticleBudget();
	let spare: ReturnType<typeof setTimeout> | undefined;
	let watching = false;
	const busy = () => falling.length || dabbed.length || spills.length || lumps.size || runs.size || fragments.length;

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

	// Where the row is on the page: asked of it at most once a frame, however many need it.
	let rect: DOMRect | undefined;
	const seen = glance(row);
	let measured: CSSNumberish | null = null;
	function place() {
		const now = document.timeline.currentTime;
		if (!rect || measured !== now || now === null) {
			rect = seen.get();
			measured = now;
		}
		return rect;
	}
	// CRM: lo alto que es el campo, mirado de vez en cuando.
	let field: { value: number; at: number } | undefined;
	function tall() {
		const now = performance.now();
		if (!field || now - field.at > 120) field = { value: under()?.offsetHeight ?? Infinity, at: now };
		return field.value;
	}
	// The box the row is over, where the page says which it is.
	const under = () => row.closest('footer')?.querySelector<HTMLElement>(
		'[data-questions-open] [data-perch], .chat-entry [data-perch]');

	// All ejecta use the same collision solver, including spray from impacts.
	let fragments: ReturnType<typeof scatter> = [];
	let burstAt = 0;
	const falling: (Drop & { release: number })[] = [];
	const dabbed: (Landing & { r: number; tint: string; born: number })[] = [];
	const dirty: number[] = [];
	const sky = sheet('drip');
	let rained = 0;

	const raining = pacer((now) => {
		// A bead can hang on a wall for almost a second. Wait for its release
		// without allocating a screen-sized canvas or measuring the composer.
		if (falling.length && !dabbed.length && !fragments.length) {
			let next = Infinity;
			for (const drop of falling) next = Math.min(next, drop.release);
			if (next > now) {
				if (dirty.length) sky.rest();
				dirty.length = 0;
				return next;
			}
		}
		const ctx = falling.length || dabbed.length || fragments.length ? sky.open() : undefined;
		if (!ctx) {
			fragments.length = falling.length = dabbed.length = dirty.length = 0;
			sky.rest();
			rest();
			return Infinity;
		}
		for (let nth = 0; nth < dirty.length; nth += 4) ctx.clearRect(dirty[nth], dirty[nth + 1], dirty[nth + 2], dirty[nth + 3]);
		dirty.length = 0;
		// They move by the time that has really passed since they last did, whatever the screen's rate; a frame that
		// was long in coming, as when the page was hidden, counts for no more than a slow one.
		budget.sample(now);
		const dt = clamp((now - rained) / 1000, 0, 0.05);
		rained = now;
		if (falling.length) {
			const box = place();
			const tab = ledge?.();
			const walls = {
				left: box.left, right: box.right, top: box.bottom, bottom: box.bottom + tall(),
				floor: view.tall, tab, button: controls?.button(), view: { left: 0, right: view.wide, ceiling: roof() }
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
					controls?.hit(hit.shoulder ? 'tab' : 'button', hit.x, hit.y, hard);
				} else if (hit.on === 'top' || hit.on === 'tab') {
					const raised = hit.on === 'tab';
					const line = film('perch', height - (raised && tab ? tab.height : 0), drop.tint, tab, raised);
					line.impact(hit.x - box.left, span, rise, drop.vx / 1500, now);
					if (raised) controls?.hit('tab', hit.x, hit.y, hard * .6);
					drying.wake();
				} else if (hit.on === 'left' || hit.on === 'right') {
					dabbed.push({ ...hit, r: drop.r, tint: drop.tint, born: now });
				} else {
					const surface = hit.on === 'west' ? 'left' : hit.on === 'east' ? 'right' : hit.on;
					const vertical = surface === 'left' || surface === 'right';
					const at = surface === 'left' ? 0 : surface === 'right' ? view.wide : surface === 'ceiling' ? roof() : view.tall;
					film(surface, at, drop.tint).impact(vertical ? hit.y : hit.x, span, rise, (vertical ? drop.vy : drop.vx) / 1500, now);
					drying.wake();
				}
				drop.r = 0;
			}
			fuse(falling);
			let kept = 0;
			for (const drop of falling) if (drop.r) falling[kept++] = drop;
			falling.length = kept;
		}
		for (const drop of falling) {
			if (drop.wait > 0) continue;
			// It stretches along its way as it gathers speed.
			const stretch = 1 + Math.min(1.25, Math.hypot(drop.vx, drop.vy) / 900);
			const long = drop.r * stretch;
			ctx.fillStyle = drop.tint;
			ctx.globalAlpha = 0.9;
			ctx.beginPath();
			ctx.ellipse(drop.x, drop.y, drop.r / Math.sqrt(stretch), long, Math.atan2(drop.vy, drop.vx) - Math.PI / 2, 0, Math.PI * 2);
			ctx.fill();
			dirty.push(drop.x - long - 2, drop.y - long - 2, 2 * long + 4, 2 * long + 4);
		}
		if (fragments.length) {
			const age = Math.max(0, now - burstAt);
			let active = 0;
			for (const piece of fragments) {
				if (age >= piece.life) continue;
				fragments[active++] = piece;
				const { x, y, scale } = fragmentAt(piece, age);
				const r = piece.r * scale;
				ctx.fillStyle = piece.tint;
				ctx.globalAlpha = scale;
				ctx.beginPath();
				ctx.ellipse(x, y, r, r * (1 + .8 * Math.max(0, 1 - age / 180)), Math.atan2(piece.vy, piece.vx) - Math.PI / 2, 0, Math.PI * 2);
				ctx.fill();
				dirty.push(x - 2 * r - 1, y - 2 * r - 1, 4 * r + 2, 4 * r + 2);
			}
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
			// On a side of the box it slips down a little while it lasts.
			const y = dab.y + (upright ? dab.r * 3 * (1 - (1 - age / dabs) ** 2) : 0);
			const from = dab.on === 'left' ? Math.PI / 2 : upright ? -Math.PI / 2 : Math.PI;
			ctx.fillStyle = dab.tint;
			ctx.globalAlpha = 0.9 * alpha;
			ctx.beginPath();
			ctx.ellipse(dab.x, y, upright ? high : wide, upright ? wide : high, 0, from, from + Math.PI);
			ctx.fill();
			dirty.push(dab.x - wide - 2, y - wide - 2, 2 * wide + 4, 2 * wide + 4);
		}
		dabbed.length = left;
		return now;
	});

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

	// The box what lies on it lies on: where its top is flat, between the corners that round away at either end, and
	// how round those are. What is spilt on it stays on that, and what there is no room for goes round the corner.
	function shelf() {
		const box = under();
		const round = box ? parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0 : 0;
		return { round, wide: row.clientWidth };
	}

	// What runs off an end of the box: a film of it round the corner and down the side, with a bead at its end that
	// lets go and falls. Each has a small surface of its own at that corner, there while it runs.
	const spills: { key: string; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; start: number; lasts: number; round: number; far: number; tint: string; let: boolean; at: () => Point }[] = [];

	const spilling = pacer((now) => {
		let next = Infinity;
		for (let nth = spills.length - 1; nth >= 0; nth--) {
			const spill = spills[nth];
			const { ctx, round, far, tint } = spill;
			const age = now - spill.start;
			if (age >= spill.lasts) {
				scrap(spill.canvas);
				spills.splice(nth, 1);
				continue;
			}
			// Run out, with its bead let go, it hangs as it is until it starts to dry.
			next = Math.min(next, spill.let && age > 900 ? Math.max(now, spill.start + 0.62 * spill.lasts) : now);
			const out = 1.3;
			// Along the top to where it rounds, round the corner, and down the side: as far as it has got.
			const lengths = [14, (Math.PI / 2) * (round + out), far];
			const whole = lengths[0] + lengths[1] + lengths[2];
			const got = whole * smooth(age / 520);
			const fade = 1 - smooth((age / spill.lasts - 0.62) / 0.38);
			ctx.clearRect(-12, -12, round + 40, round + far + 40);
			ctx.globalAlpha = 0.9 * fade;
			ctx.strokeStyle = ctx.fillStyle = tint;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			ctx.lineWidth = 2.9 * (0.55 + 0.45 * fade);
			ctx.setLineDash([got, whole + 20]);
			ctx.beginPath();
			ctx.moveTo(round + 14, -out);
			ctx.lineTo(round, -out);
			ctx.arc(round, round, round + out, -Math.PI / 2, Math.PI, true);
			ctx.lineTo(-out, round + far);
			ctx.stroke();
			ctx.setLineDash([]);
			// What gathers at its end, once it is down the side: it swells there, and then lets go.
			const down = got - lengths[0] - lengths[1];
			if (down > 0) {
				const swell = smooth((age - 420) / 380);
				const size = (2 + 1.6 * swell) * (spill.let ? 0.55 : 1) * (0.5 + 0.5 * fade);
				ctx.beginPath();
				ctx.ellipse(-out, round + down, size * 0.9, size * (1 + 0.35 * swell), 0, 0, Math.PI * 2);
				ctx.fill();
				if (!spill.let && age > 860) {
					spill.let = true;
					// Straight down, clear of the side it ran down.
					const tip = spill.at();
					shed(tip.x, tip.y, 0, 0, random(1.8, 2.8), 0, tint);
				}
			}
		}
		if (next === Infinity) rest();
		return next;
	});

	/** Has so much of it run off that end of the box, the more the further down its side. */
	function spill(end: 'left' | 'right', much: number, tint: string, tab?: { ink: InkLine; round: number; rise: number }) {
		const key = (tab ? 'tab' : 'box') + end;
		if (spills.some(spill => spill.key === key)) return;
		const round = tab?.round ?? shelf().round;
		const rise = tab?.rise ?? 0;
		const inset = tab ? (end === 'left' ? tab.ink.start : row.clientWidth - tab.ink.end) - round : 0;
		// CRM: nuestro campo es casi una píldora. Por el lado solo baja mientras sea recto: más abajo se saldría de él.
		const flat = tab ? 34 : Math.max(2, (under()?.offsetHeight ?? 68) - 2 * round);
		const far = Math.min(flat, clamp(7 + much * 0.9, 6, tab ? Math.max(6, rise - round - 7) : 34));
		// Its own corner is at the box's: it is drawn for the left end, and turned over for the right.
		const canvas = blank('spill', {
			position: 'absolute', zIndex: '0', top: 'calc(100% - ' + (12 + rise) + 'px)', [end]: inset - 12 + 'px', transform: end === 'right' ? 'scaleX(-1)' : 'none'
		});
		const dpi = sized(canvas, round + 52, round + far + 52);
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpi, 0, 0, dpi, 12 * dpi, 12 * dpi);
		stir();
		row.append(canvas);
		const at = () => {
			const box = place();
			return { x: end === 'left' ? box.left + inset - 1.3 : box.right - inset + 1.3, y: box.bottom - rise + round + far + 2 };
		};
		spills.push({ key, canvas, ctx, start: performance.now(), lasts: 3200 + much * 20, round, far, tint, let: false, at });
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
			ctx.globalAlpha = 0.93 * (1 - smooth((progress - 0.8) / 0.2));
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
			const top = roof(), x = right ? view.wide : 0;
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
		document.body.append(canvas);
		lumps.set(key, { canvas, ctx, start: now, lasts, size, tint });
		lumping.wake();
	}

	// Draw each edge as one wet profile. Changes on one level cannot wet the
	// other, even where the question tab and the composer share an x position.
	const runs = new Map<Surface | 'tab', {
		surface: Surface; at: number; tint: string; ink: InkLine;
		round: number; blocked: boolean; left: number; right: number;
	}>();
	const trace = sheet('trail');
	const strip = sheet('rail', row);
	const drawn: { rail: boolean; ctx: CanvasRenderingContext2D; rect: ReturnType<typeof patch> }[] = [];
	let movedSeat = false;

	function film(surface: Surface, at: number, tint: string, tab?: Ledge, raised = false) {
		const key = raised ? 'tab' : surface;
		const current = runs.get(key);
		if (current && current.at === at && current.tint === tint) return current.ink;
		const vertical = surface === 'left' || surface === 'right';
		let start = vertical ? roof() : 0;
		let end = vertical ? view.tall : view.wide;
		if (surface === 'perch') {
			const { round, wide } = shelf();
			const left = place().left;
			const inset = tab?.round ?? 7;
			start = raised && tab ? tab.left - left + inset : round;
			end = tab ? (raised ? tab.right - inset : tab.left) - left : wide - round;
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
		// The two sheets never overlap in canvas space. A hanging drop
		// needn't erase the rail or read the avatar's layout every frame.
		let rail = movedSeat, page = false;
		movedSeat = false;
		for (const { surface, ink } of runs.values()) {
			if (ink.next > now) {
				next = Math.min(next, ink.next);
			} else if (surface === 'perch') rail = true;
			else page = true;
		}
		let depth = 0;
		const seat = rail && !row.hasAttribute('data-flying')
			? row.querySelector<HTMLElement>('.seat')?.getBoundingClientRect() : undefined;
		const box = seat && place();
		let kept = 0;
		for (const mark of drawn) {
			if (mark.rail ? rail : page) mark.ctx.clearRect(...mark.rect);
			else drawn[kept++] = mark;
		}
		drawn.length = kept;
		for (const [key, run] of runs) {
			const { surface, at, ink, tint } = run;
			if (surface === 'perch' ? !rail : !page) continue;
			const { low, high, levels, peak, next: change, leftFlow, rightFlow } = ink.sample(now,
				surface === 'ceiling' ? (cell, length, r) => {
					shed(ink.start + cell * spacing, at + length, 0, 28, r, 0, tint);
				} : undefined);
			if (high < low) { runs.delete(key); continue; }
			next = Math.min(next, change);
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
			if (surface === 'perch' && seat && box && Math.abs(seat.bottom - box.bottom - at + height) < 4) {
				const center = Math.round((seat.left + seat.width / 2 - box.left - ink.start) / spacing);
				for (let i = Math.max(low, center - 2); i <= Math.min(high, center + 2); i++) depth = Math.max(depth, levels[i]);
			}
			const ctx = surface === 'perch' ? strip.open() : trace.open();
			if (!ctx || peak < .02) continue;
			const x = (i: number) => ink.start + i * spacing;
			drawn.push({ rail: surface === 'perch', ctx, rect: patch(surface, at, x(low), x(high), peak) });
			ctx.save();
			// Local x follows the edge. Negative y goes out of the surface.
			if (surface === 'left' || surface === 'right') ctx.transform(0, 1, surface === 'left' ? -1 : 1, 0, at, 0);
			else ctx.transform(1, 0, 0, surface === 'ceiling' ? -1 : 1, 0, at);
			ctx.globalAlpha = surface === 'perch' ? 1 : .94;
			ctx.fillStyle = tint;
			ctx.beginPath();
			for (let i = low; i <= high;) {
				if (levels[i] < .02) { i++; continue; }
				const first = i;
				while (i <= high && levels[i] >= .02) i++;
				const last = i - 1;
				const left = Math.max(ink.start, x(first) - 7);
				const right = Math.min(ink.end, x(last) + 7);
				// Round the ends inside the support, including the first and
				// last grid cells. Never clip a crest at the lip.
				const px = (j: number) => clamp(x(j), left + 2, right - 2);
				ctx.moveTo(left, 0);
				ctx.quadraticCurveTo(left + 1, -levels[first] * .55, px(first), -levels[first] * .72);
				for (let j = first; j < last; j++) {
					ctx.quadraticCurveTo(px(j), -levels[j], (px(j) + px(j + 1)) / 2, -(levels[j] + levels[j + 1]) / 2);
				}
				ctx.quadraticCurveTo(px(last), -levels[last], right - 1, -levels[last] * .35);
				ctx.quadraticCurveTo(right, -levels[last] * .18, right, 0);
				if (key === 'tab') {
					// Cross the button's one-pixel border and merge into its
					// inner rim. Taper this overlap away with the last wet cells.
					for (let j = last; j >= first; j--) {
						ctx.lineTo(px(j), Math.min(1.6, levels[j] * .75));
					}
				}
				ctx.closePath();
			}
			ctx.fill();
			for (const bead of ink.pendants.values()) {
				const { radius: r, length, neck } = bead;
				if (r < .35) continue;
				const cx = x(bead.at);
				const y = -length;
				const join = y + .6 * r;
				const root = Math.max(join, -levels[Math.round(bead.at)] * .6);
				const pinch = Math.min(root, join + r);
				ctx.beginPath();
				ctx.moveTo(cx - 1.65 * r, 0);
				ctx.bezierCurveTo(cx - neck, root, cx - neck, pinch, cx - .8 * r, join);
				ctx.arc(cx, y, r, Math.PI - joinAngle, 2 * Math.PI + joinAngle);
				ctx.bezierCurveTo(cx + neck, pinch, cx + neck, root, cx + 1.65 * r, 0);
				ctx.fill();
			}
			ctx.fillStyle = 'white';
			for (let i = low + 1; i < high; i++) {
				const h = levels[i];
				if (h < 5 || h <= levels[i - 1] || h < levels[i + 1]) continue;
				ctx.globalAlpha = .5 * smooth((h - 5) / 5);
				ctx.beginPath();
				ctx.ellipse(x(i) - 1, -h * .68, Math.min(2.5, h * .22), .72, -.22, 0, Math.PI * 2);
				ctx.fill();
				i += 2;
			}
			ctx.restore();
		}
		if (rail || !runs.size) blend(depth);
		if (!runs.size) {
			trace.rest();
			strip.rest();
			rest();
		}
		return next;
	});

	// A thick pool can be grazed even while the body clears its support.
	// Use the bounds already measured by toss, without another layout read.
	function skim(x: number, y: number, point: Point, stage: Stage) {
		if (!runs.size) return;
		const now = performance.now();
		for (const [key, { ink }] of runs) {
			const vertical = key === 'left' || key === 'right';
			const offset = key === 'perch' || key === 'tab' ? stage.boxLeft : 0;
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
			controls?.hit('tab', to, at, .42);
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
		const { surface, force, slide } = hit;
		const onBox = surface === 'perch';
		const smear = clamp(Math.abs(slide) / 2200, 0, 1);
		const shape = random(.72, 1.32);
		const mass = random(1, 1.6) * (Math.random() < .15 ? 1.55 : 1);
		const span = Math.min(76, (14 + force * 24 + smear * 9) * shape * mass ** .42);
		const high = Math.min(22, (5 + force * 10) * (1 - smear * .35) * mass / shape);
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
		if (rise) controls?.hit('tab', hit.x, hit.y + radius - 1, force);
		// Eject along the contact normal, inheriting tangential momentum.
		// Their landings rejoin the wet profile without another spray.
		const count = budget.count(Math.round(5 * force * force + force));
		const sign = surface === 'right' || surface === 'ceiling' ? -1 : 1;
		const px = onBox ? hit.x : x, py = onBox ? place().bottom - rise : y;
		for (let i = 0; i < count; i++) {
			const out = sign * random(70, 145 + 265 * force);
			const along = random(-1, 1) * (90 + 200 * force) + clamp(slide * .12, -240, 240);
			const size = random(1.5, 2.2 + 1.1 * force);
			const inset = sign * (size + 1);
			shed(px + (vertical ? inset : random(-6, 6)), py + (vertical ? random(-6, 6) : -inset),
				vertical ? out : along, vertical ? along : -out, size, random(0, 45), tint);
		}
		const [wide, tall] = [view.wide, view.tall];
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

	// The supporting surface changed shape or disappeared. Wall ink is unaffected.
	function clearRail() {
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
		drawn.length = 0;
		runs.clear();
		rect = undefined;
		for (const loop of [raining, drying]) loop.wake();
	}

	/** Takes all of it away, and leaves nothing waiting: no frame, no timer, and nothing listening. */
	function clear() {
		blend(0);
		clearTimeout(spare);
		spare = undefined;
		window.removeEventListener('resize', resized);
		watching = false;
		for (const loop of [raining, spilling, lumping, drying]) loop.stop();
		fragments.length = falling.length = dabbed.length = dirty.length = drawn.length = 0;
		runs.clear();
		rect = undefined;
		sky.close();
		trace.close();
		strip.close();
		for (const one of spills) scrap(one.canvas);
		spills.length = 0;
		for (const one of lumps.values()) scrap(one.canvas);
		lumps.clear();
		upper.fill(-Infinity);
		stainedAt = -Infinity;
	}

	function burst(buttons: Point[], tint: string) {
		const now = performance.now();
		const box = place();
		const spots: Spot[] = buttons.map(point => ({ ...point, tint, depth: 6 }));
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
				const x = vertical ? normal : surface === 'perch' ? box.left + along : along;
				const y = vertical ? along : surface === 'perch' ? box.bottom - height + normal : normal;
				spots.push({ x, y, tint, depth, surface });
				i += 3;
			}
		}
		for (const [key, lump] of lumps) {
			const radius = lump.size / 2;
			spots.push({ x: key[0] === 'l' ? radius : view.wide - radius,
				y: view.tall - radius,
				depth: radius, tint: lump.tint, surface: 'floor' });
		}
		for (const spill of spills) spots.push({ ...spill.at(), depth: 4, tint: spill.tint });
		for (const dab of dabbed) spots.push({ x: dab.x, y: dab.y, depth: dab.r, tint: dab.tint });
		for (const drop of falling) if (now >= drop.release) spots.push({ x: drop.x, y: drop.y, depth: drop.r, tint: drop.tint });
		clear();
		if (!spots.length) return;
		fragments = scatter(spots, budget.count(most));
		burstAt = now;
		stir();
		raining.wake();
	}

	return {
		placed: () => {
			if (!runs.has('perch') && !runs.has('tab')) return;
			movedSeat = true;
			drying.wake();
		},
		burst,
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
