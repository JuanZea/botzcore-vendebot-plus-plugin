import { smooth } from './drying.ts';
import { clamp, type Ledge } from './flight.ts';

/** Nearer to what the body they come off falls by (2650) than a slow rain, and still slow enough to be seen falling. */
export const gravity = 1700;

/** A drop in the air: where it is, how fast it goes, how large it is, and how long until it is let go, in seconds. */
export type Drop = { x: number; y: number; vx: number; vy: number; r: number; wait: number; tint: string };
export type Walls = {
	left: number; right: number; top: number; bottom: number; floor: number; tab?: Ledge;
	view?: { left: number; right: number; ceiling: number };
	button?: { x: number; y: number; radius: number };
};
export type Landing = {
	x: number; y: number; speed: number;
	on: 'top' | 'tab' | 'left' | 'right' | 'floor' | 'west' | 'east' | 'ceiling' | 'button';
	shoulder?: boolean;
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
	const button = walls.button;
	if (button) {
		const span = Math.min(dt, when);
		const dx = x - button.x, dy = y - button.y;
		const slope = vy + gravity * span / 2;
		const speed2 = vx * vx + slope * slope;
		const toward = -(dx * vx + dy * slope);
		const gap = dx * dx + dy * dy - (button.radius + drop.r) ** 2;
		const discriminant = toward * toward - speed2 * gap;
		if (gap > 0 && toward > 0 && discriminant >= 0) {
			const time = (toward - Math.sqrt(discriminant)) / speed2;
			if (time <= span) { when = time; on = 'button'; }
		}
	}
	const t = Math.min(when, dt);
	drop.x = x + vx * t;
	drop.y = fallen(t);
	drop.vy = vy + gravity * t;
	if (when <= dt) return { x: drop.x, y: drop.y, on, speed: Math.hypot(vx, drop.vy),
		...(shoulder && (on === 'left' || on === 'right') && { shoulder: true }) };
}

// Drops are looked for by the square of the page they are in: its side is more than two of the stoutest can be apart
// and touch, so whatever touches one is in its square or in one of those about it.
const stout = 6;
const cell = 14;

/**
 * Makes one drop of any two in the air that touch: as much of it as there was of both, where the middle of their
 * weight was and going as the two of them were together, in the colour of the larger. The one taken in is left
 * with no size, for whoever keeps them to drop. Each is compared only with those in the squares about it.
 */
export function fuse(drops: Drop[]) {
	if (drops.length < 2) return;
	const grid = new Map<number, Drop[]>();
	for (const drop of drops) {
		if (drop.wait > 0 || !drop.r) continue;
		const [gx, gy] = [Math.floor(drop.x / cell), Math.floor(drop.y / cell)];
		const touches = (other: Drop) =>
			other.r ** 3 + drop.r ** 3 <= stout ** 3 && Math.hypot(other.x - drop.x, other.y - drop.y) < 0.8 * (other.r + drop.r);
		let into: Drop | undefined;
		for (let nth = 0; nth < 9 && !into; nth++) into = grid.get((gy + Math.floor(nth / 3) - 1) * 4096 + gx + (nth % 3) - 1)?.find(touches);
		if (!into) {
			const here = grid.get(gy * 4096 + gx);
			if (here) here.push(drop);
			else grid.set(gy * 4096 + gx, [drop]);
			continue;
		}
		const [mine, more] = [into.r ** 3, drop.r ** 3];
		const share = more / (mine + more);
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
		size: (1 - (1 - clamp(age / 80, 0, 1)) ** 3) * (1 - 0.6 * smooth((t - 0.4) / 0.6)),
		alpha: 1 - smooth((t - 0.55) / 0.45)
	};
}
