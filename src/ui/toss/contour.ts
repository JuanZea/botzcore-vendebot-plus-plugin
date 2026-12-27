import { clamp, type Point } from './flight.ts';
import type { Overhang } from './obstacles.ts';
import { spacing } from './ink.ts';
import { smooth } from './drying.ts';

type Sample = Point & { nx: number; ny: number; limit: number };
type Segment = Sample & { start: number; length: number; radius: number };

// Follow the exposed border with the solid on the left. Distance is
// measured along the surface, even around a shoulder. A negative radius
// is a concave fillet where a label joins the underside of the bar.
function on(segment: Segment, d: number): Sample {
	const { x, y, nx, ny, radius, limit } = segment;
	if (!radius) return { x: x + ny * d, y: y - nx * d, nx, ny, limit };
	const s = Math.sin(d / radius), c = Math.cos(d / radius);
	const u = nx * c + ny * s, v = ny * c - nx * s;
	return { x: x + radius * (u - nx), y: y + radius * (v - ny), nx: u, ny: v, limit };
}

export function contour(root: Overhang, blocks: readonly Overhang[], roof = 0) {
	const parts: Segment[] = [];
	const { top = 0, bottom, round } = root;
	const left = Number.isFinite(root.left) ? root.left : root.outside ?? 0;
	const right = Number.isFinite(root.right) ? root.right : root.outside ?? left;
	const west = Number.isFinite(root.left), east = Number.isFinite(root.right);
	const r = Math.max(0, Math.min(round, (bottom - top) / 2, (right - left) / 2));
	let length = 0;
	function line(x: number, y: number, nx: number, ny: number, distance: number) {
		if (distance <= 0) return;
		parts.push({ x, y, nx, ny, start: length, length: distance, radius: 0, limit: 26 });
		length += distance;
	}
	function turn(x: number, y: number, nx: number, ny: number, radius: number) {
		if (!radius) return;
		const arc = Math.abs(radius) * Math.PI / 2;
		// At the centre of a concave arc its normals meet. Keep the
		// film below that distance so the free surface never folds back.
		const limit = radius < 0 ? -radius * .94 : 26;
		parts.push({ x, y, nx, ny, start: length, length: arc, radius, limit });
		length += arc;
	}

	// In a shallow slot the film can creep a short way across the
	// top, thinning out instead of ending squarely on the corner.
	const cap = top > roof && top - roof <= 10 ? Math.min(12, (right - left) / 2 - r) : 0;
	if (west) {
		line(left + r + cap, top, 0, -1, cap);
		turn(left + r, top, 0, -1, r);
		line(left, top + r, -1, 0, bottom - top - 2 * r);
	}
	turn(left, bottom - r, -1, 0, r);
	let cursor = left + r;
	const children = blocks.filter(b => b.parent === root).sort((a, b) => a.left - b.left);
	for (let i = 0; i < children.length; i++) {
		const lip = children[i];
		const radius = Math.min(lip.round, lip.bottom - bottom, (lip.right - lip.left) / 2);
		if (radius <= 0 || lip.left < cursor || lip.right > right - r) continue;
		const next = children[i + 1];
		const room = next ? (next.left - lip.right) / 2 : right - r - lip.right;
		const shoulder = Math.max(0, Math.min(lip.shoulder ?? 0, lip.left - cursor, room, lip.bottom - radius - bottom));
		line(cursor, bottom, 0, 1, lip.left - shoulder - cursor);
		turn(lip.left - shoulder, bottom, 0, 1, -shoulder);
		line(lip.left, bottom + shoulder, -1, 0, lip.bottom - radius - bottom - shoulder);
		turn(lip.left, lip.bottom - radius, -1, 0, radius);
		line(lip.left + radius, lip.bottom, 0, 1, lip.right - lip.left - 2 * radius);
		turn(lip.right - radius, lip.bottom, 0, 1, radius);
		line(lip.right, lip.bottom - radius, 1, 0, lip.bottom - radius - bottom - shoulder);
		turn(lip.right, bottom + shoulder, 1, 0, -shoulder);
		cursor = lip.right + shoulder;
	}
	line(cursor, bottom, 0, 1, right - r - cursor);
	turn(right - r, bottom, 0, 1, r);
	if (east) {
		line(right, bottom - r, 1, 0, bottom - top - 2 * r);
		turn(right, top + r, 1, 0, r);
		line(right - r, top, 0, -1, cap);
	}

	// Project a contact onto the nearest segment. Testing the analytic
	// arcs keeps a moving hand continuous through both changes of normal.
	function along(x: number, y: number) {
		let best = Infinity, at = 0;
		for (const part of parts) {
			const dx = x - part.x, dy = y - part.y;
			const across = dx * part.ny - dy * part.nx;
			const out = dx * part.nx + dy * part.ny;
			const r = part.radius;
			let s: number, d: number;
			if (!r) {
				s = clamp(across, 0, part.length);
				d = (across - s) ** 2 + out * out;
			} else {
				const a = (out + r) * Math.sign(r);
				if (across <= 0 && across <= a) { s = 0; d = dx * dx + dy * dy; }
				else if (a <= 0) { s = part.length; d = (across - Math.abs(r)) ** 2 + a * a; }
				else {
					d = (Math.sqrt(across * across + a * a) - Math.abs(r)) ** 2;
					if (d >= best) continue;
					s = Math.abs(r) * Math.atan2(across, a);
				}
			}
			if (d >= best) continue;
			at = part.start + s;
			if (d < .0001) return at;
			best = d;
		}
		return at;
	}

	// Precompute the normals and downhill reach once, never in a paint.
	const shoulders = parts.filter(p => p.radius < 0).map(p => ({
		from: Math.max(0, Math.floor((p.start - 9) / spacing)),
		to: Math.min(Math.ceil(length / spacing), Math.ceil((p.start + p.length + 9) / spacing)),
		r: -p.radius
	}));
	const count = Math.ceil(length / spacing) + 1;
	const points: Sample[] = [];
	const fall = new Float32Array(count);
	const pool = new Int32Array(count).fill(-1);
	let segment = 0;
	for (let i = 0; i < count; i++) {
		const d = Math.min(length, i * spacing);
		while (segment + 1 < parts.length && d > parts[segment + 1].start) segment++;
		const part = parts[segment];
		const p = on(part, d - part.start);
		if (p.ny < 0) {
			p.limit = clamp((p.y - roof) / -p.ny, 0, p.limit);
			// Ease the toe of a saturated film back to the ledge. Without
			// this bound a full slot would end in a vertical cut.
			if (cap && !part.radius) p.limit *= smooth(Math.min(d, length - d) / Math.min(cap, 2 * spacing));
		}
		points.push(p);
		if (p.ny > .98 && !part.radius)
			pool[i] = segment * count + Math.floor((d - part.start) / (26 * spacing));
	}
	// A downhill path ends on the next level stretch. A droplet on
	// one side of a tab cannot jump to the other side through the label.
	for (let i = count - 2; i >= 0; i--) {
		if (points[i].nx < -.06 && points[i + 1].y >= points[i].y)
			fall[i] = 1 + Math.max(0, fall[i + 1]);
	}
	for (let i = 1; i < count; i++) {
		if (points[i].nx > .06 && points[i - 1].y >= points[i].y)
			fall[i] = -1 + Math.min(0, fall[i - 1]);
	}
	return { length, along, points, fall, pool, left, right, top, bottom, west, east, children, shoulders, cap };
}

export type Contour = ReturnType<typeof contour>;
