import { smooth } from './drying.ts';
import { clamp, type Ledge, type Surface } from './flight.ts';
import { against, intercept, type Obstacle, type Strike } from './obstacles.ts';

/** Nearer to what the body they come off falls by (2650) than a slow rain, and still slow enough to be seen falling. */
export const gravity = 1700;

/** A drop in the air: where it is, how fast it goes, how large it is, and how long until it is let go, in seconds. */
export type Drop = {
	x: number; y: number; vx: number; vy: number; r: number; wait: number; tint: string;
	join?: { angle: number; weight: number; age: number };
};
export type Walls = Obstacle & {
	left: number; right: number; top: number; bottom: number; floor: number; tab?: Ledge;
	view?: { left: number; right: number; ceiling: number };
	film?: (surface: Surface, along: number, raised?: boolean) => number;
	panel?: (obstacle: Strike) => number;
};
export type Landing = {
	x: number; y: number; speed: number;
	on: 'top' | 'tab' | 'left' | 'right' | 'floor' | 'west' | 'east' | 'ceiling' | 'button' | 'panel';
	shoulder?: boolean;
	obstacle?: Strike;
};

/**
 * Moves a drop on by so many seconds along the parabola it falls by, which is the same path however the time is cut
 * into frames. Where that path meets the top or a side of the box, or the foot of the page, it stops there and that
 * is told, however far the frame would have carried it. One that starts within the box falls in front of it.
 */
export function advance(drop: Drop, dt: number, walls: Walls): Landing | undefined {
	if (drop.wait > 0) {
		drop.wait -= dt;
		if (drop.wait > 0) return;
		// Let go part of the way through the frame, it falls for the rest of it.
		dt = -drop.wait;
		drop.wait = 0;
	}
	if (drop.join && (drop.join.age += dt / .185) >= 1) drop.join = undefined;
	const { x, y, vx, vy } = drop;
	const fallen = (t: number) => y + vy * t + (gravity * t * t) / 2;
	// When it comes down to a level it is not yet below.
	const reaches = (level: number) => (Math.sqrt(vy * vy + 2 * gravity * (level - y)) - vy) / gravity;
	let when = y > walls.floor || (y === walls.floor && vy >= 0) ? 0 : reaches(walls.floor);
	let on: Landing['on'] = 'floor';
	let shoulder = false;
	const view = walls.view;
	if (view) {
		const side = vx > 0 ? view.right : view.left;
		const time = vx ? Math.max(0, (side - x) / vx) : Infinity;
		if (time < when) {
			when = time;
			on = vx > 0 ? 'east' : 'west';
		}
		// The first root is the ascending crossing, even if a whole arc
		// fits inside a single frame.
		const speed2 = vy * vy - 2 * gravity * (y - view.ceiling);
		if (vy < 0 && speed2 >= 0) {
			const t = Math.max(0, (-vy - Math.sqrt(speed2)) / gravity);
			if (t < when) { when = t; on = 'ceiling'; }
		}
	}
	const tab = walls.tab;
	if (tab) {
		const ledge = walls.top - tab.height;
		const time = y <= ledge ? reaches(ledge) : Infinity;
		if (time < when && x + vx * time >= tab.left && x + vx * time <= tab.right) {
			when = time;
			on = 'tab';
		}
		const side = vx > 0 && x < tab.left ? 'left' : vx < 0 && x > tab.right ? 'right' : undefined;
		if (side) {
			const t = (tab[side] - x) / vx;
			if (t < when && fallen(t) > ledge && fallen(t) < walls.top) {
				when = t;
				on = side;
				shoulder = true;
			}
		}
	}
	const top = y <= walls.top ? reaches(walls.top) : Infinity;
	const crossing = x + vx * top;
	if (top < when && crossing >= walls.left && crossing <= walls.right && (!tab || crossing < tab.left || crossing > tab.right)) {
		when = top;
		on = 'top';
	}
	// A side of the box is met from outside it, going towards it, below its top.
	const side = vx > 0 && x < walls.left ? 'left' : vx < 0 && x > walls.right ? 'right' : undefined;
	if (side) {
		const t = (walls[side] - x) / vx;
		if (t < when && fallen(t) > walls.top && fallen(t) < walls.bottom) {
			when = t;
			on = side;
			shoulder = false;
		}
	}
	// A swept segment catches a fast bead even when neither endpoint is
	// inside the button. Over a 50ms frame the arc differs by < 0.54px.
	if (walls.button || walls.blocks?.length) {
		const span = Math.min(dt, when);
		const slope = vy + gravity * span / 2;
		const hit = intercept(x, y, vx * span, slope * span, drop.r, walls);
		if (hit) {
			drop.x = hit.x + hit.nx * drop.r;
			drop.y = hit.y + hit.ny * drop.r;
			drop.vy = vy + gravity * span * hit.time;
			return { x: drop.x, y: drop.y, on: hit.target === 'button' ? 'button' : 'panel',
				speed: Math.hypot(vx, drop.vy), obstacle: hit };
		}
	}
	const t = Math.min(when, dt);
	drop.x = x + vx * t;
	drop.y = fallen(t);
	drop.vy = vy + gravity * t;
	if (when <= dt) return { x: drop.x, y: drop.y, on, speed: Math.hypot(vx, drop.vy),
		...(shoulder && (on === 'left' || on === 'right') && { shoulder: true }) };
	if (walls.film || walls.panel) return wick(drop, walls);
}

// A falling drop joins the free surface rather than vanishing into a
// thick pool for several frames. Only test approaching drops within the
// maximum film depth. This also lets fresh ejecta escape the same pool.
function wick(drop: Drop, walls: Walls): Landing | undefined {
	const { x, y, vx, vy, r } = drop;
	const { view, tab, top, panel, film } = walls;
	let on: Landing['on'] | undefined;
	const limit = 26 + r;
	if (panel && walls.blocks) for (const block of walls.blocks) {
		const hit = against(x, y, limit, block);
		if (!hit || hit.nx * vx + hit.ny * vy >= 0) continue;
		const gap = (x - hit.x) * hit.nx + (y - hit.y) * hit.ny;
		if (gap >= 0 && panel(hit) > Math.max(.25, gap - r))
			return { x, y, on: 'panel', speed: Math.hypot(vx, vy), obstacle: hit };
	}
	if (!film) return;
	if (vy > 0) {
		if (x >= walls.left && x <= walls.right && y <= top && top - y <= limit + (tab?.height ?? 0)) {
			const raised = !!tab && x >= tab.left && x <= tab.right;
			const gap = top - (raised ? tab!.height : 0) - y;
			if (gap >= 0 && gap < limit && film('perch', x - walls.left, raised) > Math.max(.25, gap - r))
				on = raised ? 'tab' : 'top';
		}
		if (!on && walls.floor - y < limit && film('floor', x) > Math.max(.25, walls.floor - y - r)) on = 'floor';
	} else if (view && vy < 0 && y - view.ceiling < limit && film('ceiling', x) > Math.max(.25, y - view.ceiling - r)) {
		on = 'ceiling';
	}
	if (!on && view) {
		if (vx < 0 && x - view.left < limit && film('left', y) > Math.max(.25, x - view.left - r)) on = 'west';
		if (vx > 0 && view.right - x < limit && film('right', y) > Math.max(.25, view.right - x - r)) on = 'east';
	}
	if (on) return { x, y, on, speed: Math.hypot(vx, vy) };
}

// Drops are looked for by the square of the page they are in: its side is more than two of the stoutest can be apart
// and touch, so whatever touches one is in its square or in one of those about it.
const stout = 6;
const cell = 14;

// Only indices live here. Reuse the same small spatial hash even after a
// burst, without retaining any droplets or allocating buckets every frame.
const heads = new Int32Array(512);
let links = new Int32Array(192);
const bucket = (x: number, y: number) => (x + 47 * y) & (heads.length - 1);

/**
 * Makes one drop of any two in the air that touch: as much of it as there was of both, where the middle of their
 * weight was and going as the two of them were together, in the colour of the larger. The one taken in is left
 * with no size, for whoever keeps them to drop. Each is compared only with those in the squares about it.
 */
export function fuse(drops: Drop[], dt = 0) {
	if (drops.length < 2) return;
	if (links.length < drops.length) links = new Int32Array(drops.length);
	heads.fill(-1);
	for (let i = 0; i < drops.length; i++) {
		const drop = drops[i];
		if (drop.wait > 0 || !drop.r) continue;
		const gx = Math.floor(drop.x / cell), gy = Math.floor(drop.y / cell);
		let into: Drop | undefined;
		search: for (let y = gy - 1; y <= gy + 1; y++) {
			for (let x = gx - 1; x <= gx + 1; x++) {
				for (let j = heads[bucket(x, y)]; j >= 0; j = links[j]) {
					const other = drops[j];
					const dx = other.x - drop.x, dy = other.y - drop.y;
					const sum = other.r + drop.r;
					const d2 = dx * dx + dy * dy;
					if (d2 >= (sum + 1) ** 2) continue;
					const volume = other.r ** 3 + drop.r ** 3;
					if (volume > stout ** 3) {
						// A pair too heavy for one bead sheds its relative speed
						// instead. Release the compression along the shared normal.
						if (dt <= 0 || d2 >= sum * sum) continue;
						const d = Math.sqrt(d2);
						const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
						const closing = (drop.vx - other.vx) * nx + (drop.vy - other.vy) * ny;
						const yieldSpeed = (sum - d) * 18 * (1 - Math.exp(-36 * dt));
						const push = Math.max(0, 1.09 * closing + yieldSpeed);
						const share = other.r ** 3 / volume;
						drop.vx -= nx * push * share;
						drop.vy -= ny * push * share;
						other.vx += nx * push * (1 - share);
						other.vy += ny * push * (1 - share);
						continue;
					}
					if (d2 >= .64 * sum * sum) {
						// A meniscus pulls two touching, co-moving beads together.
						// Split the impulse by volume so it cannot propel the pair.
						const vx = other.vx - drop.vx, vy = other.vy - drop.vy;
						if (dt <= 0 || vx * vx + vy * vy > 220 ** 2) continue;
						const d = Math.sqrt(d2);
						const pull = (1 - Math.exp(-28 * dt)) * Math.min(1, sum + 1 - d);
						const ax = pull * (vx + 36 * dx / d), ay = pull * (vy + 36 * dy / d);
						const share = other.r ** 3 / volume;
						drop.vx += ax * share;
						drop.vy += ay * share;
						other.vx -= ax * (1 - share);
						other.vy -= ay * (1 - share);
						continue;
					}
					into = other;
					break search;
				}
			}
		}
		if (!into) {
			const bin = bucket(gx, gy);
			links[i] = heads[bin];
			heads[bin] = i;
			continue;
		}
		const mine = into.r ** 3, more = drop.r ** 3;
		const share = more / (mine + more);
		if (dt > 0) {
			// The union starts elongated along the line of centres. A
			// small satellite perturbs a large drop much less than a peer.
			into.join = { angle: Math.atan2(drop.y - into.y, drop.x - into.x), weight: 4 * share * (1 - share), age: 0 };
		}
		into.x += (drop.x - into.x) * share;
		into.y += (drop.y - into.y) * share;
		into.vx += (drop.vx - into.vx) * share;
		into.vy += (drop.vy - into.vy) * share;
		if (more > mine) into.tint = drop.tint;
		into.r = Math.cbrt(mine + more);
		drop.r = 0;
	}
}

/** What a drop leaves where it lands is there so long, in milliseconds. */
export const dabs = 850;

/** How it lies so long after: it spreads at once, then dries from its edge in, and fades as the last of it goes. */
export function dabAt(age: number) {
	const t = age / dabs;
	return {
		size: (1 - (1 - clamp(age / 80, 0, 1)) ** 3) * (1 - smooth((t - .47) / .53)),
		alpha: 1 - smooth((t - .81) / .19)
	};
}
