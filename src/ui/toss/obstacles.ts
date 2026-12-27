import type { Point } from './flight.ts';

// Panels and chat tabs hang just below the header. The gap above them
// is too small to pass through. Only their sides and lower corners face
// the play area. All distances here are in viewport CSS pixels.
export type Overhang = {
	left: number; right: number; bottom: number; round: number;
	// A dock can seal the gap to the window for the body. Ink only
	// adheres to its actual border, including the inset on that side.
	top?: number; outside?: number;
	// A hanging tab shares the same wet contour as the bar above it.
	parent?: Overhang; shoulder?: number;
};
export type Button = Point & { radius: number };
export type Obstacle = { blocks?: readonly Overhang[]; button?: Button };
export type Strike = Point & { nx: number; ny: number; target: 'panel' | 'button' | 'box'; block?: Overhang };

// Minimum centre height under a rounded lip at this x, including the
// avatar's radius. In a narrow gap the nearest side may be unreachable.
export function under(x: number, radius: number, block: Overhang) {
	const { left, right, bottom, round } = block;
	const dx = Math.max(0, left + round - x, x - right + round);
	return dx >= radius + round ? -Infinity : bottom - round + Math.sqrt((radius + round) ** 2 - dx * dx);
}

// Project onto the exposed contour, including a drag that goes all the
// way through a panel in a single pointer sample. The normal points out.
export function against(x: number, y: number, radius: number, block: Overhang): Strike | undefined {
	const { left, right, bottom, round } = block;
	if (y > bottom + radius || x < left - radius || x > right + radius) return;
	const cx = Math.max(left + round, Math.min(right - round, x));
	const cy = Math.min(y, bottom - round);
	const dx = x - cx, dy = y - cy;
	const d2 = dx * dx + dy * dy;
	if (d2 > (round + radius) ** 2) return;
	if (!d2) {
		if (bottom - y <= Math.min(x - left, right - x)) return { x, y: bottom, nx: 0, ny: 1, target: 'panel', block };
		const west = x - left < right - x;
		return { x: west ? left : right, y, nx: west ? -1 : 1, ny: 0, target: 'panel', block };
	}
	const d = Math.sqrt(d2);
	const nx = dx / d, ny = dy / d;
	return { x: cx + nx * round, y: cy + ny * round, nx, ny, target: 'panel', block };
}

// A held point inside a corner has two possible exits. Switching to the
// nearest one halfway through would teleport the avatar across the lip.
// Walk the exposed arc instead. A short bar favours its underside, a
// deep dock lets the hand slide in either direction around the corner.
export function roll(x: number, y: number, radius: number, top: number, block: Overhang): Point {
	const { left, right, bottom, round } = block;
	const sign = x - left < right - x ? -1 : 1;
	const cx = sign < 0 ? left + round : right - round;
	const cy = bottom - round;
	const dx = (x - cx) * sign, dy = y - cy;
	const r = radius + round;
	if (cy - top > r && (!Number.isFinite(left) || !Number.isFinite(right))) {
		// Project diagonally near the corner. Fade out the tangential
		// shift over the next radius of travel on each straight face.
		// Deep pressure near the head of a dock belongs to its side.
		// Fade that bias to zero at either exposed face. Even a long
		// horizontal drag must not carry the hand to the bottom corner.
		const d = dx - dy + .8 * Math.max(0, -Math.max(dx, dy));
		if (d >= r) return { x: cx + sign * r, y: cy + Math.max(dy, 2 * (r - d)) };
		if (d <= -r) return { x: cx + sign * Math.max(dx, 2 * (r + d)), y: cy + r };
		const sum = Math.sqrt(2 * r * r - d * d);
		return { x: cx + sign * (sum + d) / 2, y: cy + (sum - d) / 2 };
	}
	if (dx <= 0) return { x, y: cy + r };
	const side = Math.max(0, -dy);
	const angle = dy > 0 ? Math.acos(Math.min(1, dy / r)) : Math.PI / 2;
	const span = dy > 0 ? Math.sqrt(Math.max(0, r * r - dy * dy)) : r;
	const distance = (side + angle * r) * Math.max(0, 1 - dx / (span || r));
	if (side && distance <= side) return { x: cx + sign * r, y: y + distance };
	const a = angle - (distance - side) / r;
	return { x: cx + sign * r * Math.sin(a), y: cy + r * Math.cos(a) };
}

// Swept circle against the jump button. A throw can cover its entire
// diameter between paints. Ignore contacts that start inside and recede.
function circleTime(dx: number, dy: number, vx: number, vy: number, radius: number) {
	const toward = -(dx * vx + dy * vy);
	if (toward <= 0) return Infinity;
	const gap = dx * dx + dy * dy - radius * radius;
	if (gap <= 0) return 0;
	const speed2 = vx * vx + vy * vy;
	const disc = toward * toward - speed2 * gap;
	return disc < 0 ? Infinity : gap / (toward + Math.sqrt(disc));
}

// Sweep a segment against the exposed faces and quarter-circles. The
// same test handles fast drops, the body and its predictive glance.
export function intercept(x: number, y: number, dx: number, dy: number, radius: number, scene: Obstacle) {
	let first = Infinity, hit: (Strike & { time: number }) | undefined;
	const { button, blocks } = scene;
	if (button) {
		const t = circleTime(x - button.x, y - button.y, dx, dy, radius + button.radius);
		if (t <= 1) {
			const ax = x + t * dx - button.x, ay = y + t * dy - button.y;
			const length = Math.hypot(ax, ay);
			const nx = ax / length, ny = ay / length;
			first = t;
			hit = { target: 'button', x: button.x + nx * button.radius, y: button.y + ny * button.radius, nx, ny, time: t };
		}
	}
	if (!blocks) return hit;
	for (const block of blocks) {
		if (y + Math.min(0, dy) > block.bottom + radius ||
			x + Math.max(0, dx) < block.left - radius || x + Math.min(0, dx) > block.right + radius) continue;
		const { left, right, bottom, round } = block;
		const west = left + round, east = right - round, base = bottom - round;
		if (dy < 0) {
			const t = (bottom + radius - y) / dy;
			const at = x + dx * t;
			if (t >= 0 && t <= 1 && t < first && at >= west && at <= east) {
				first = t;
				hit = { target: 'panel', block, x: at, y: bottom, nx: 0, ny: 1, time: t };
			}
		}
		if (dx) {
			const side = dx > 0 ? left : right, nx = dx > 0 ? -1 : 1;
			const t = (side + nx * radius - x) / dx;
			const at = y + dy * t;
			if (t >= 0 && t <= 1 && t < first && at <= base) {
				first = t;
				hit = { target: 'panel', block, x: side, y: at, nx, ny: 0, time: t };
			}
		}
		if (y + Math.max(0, dy) < base) continue;
		for (let sign = -1; sign <= 1; sign += 2) {
			const cx = sign < 0 ? west : east;
			if (!Number.isFinite(cx) || (x - cx) * sign + Math.max(0, dx * sign) < 0) continue;
			const t = circleTime(x - cx, y - base, dx, dy, radius + round);
			if (t > 1 || t >= first) continue;
			const ax = x + dx * t - cx, ay = y + dy * t - base;
			if (ax * sign < 0 || ay < 0) continue;
			const d = Math.hypot(ax, ay);
			const nx = ax / d, ny = ay / d;
			first = t;
			hit = { target: 'panel', block, x: cx + nx * round, y: base + ny * round, nx, ny, time: t };
		}
	}
	return hit;
}
