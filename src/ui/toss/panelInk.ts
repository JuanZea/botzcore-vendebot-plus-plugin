import { contour, type Contour } from './contour.ts';
import { InkLine, spacing } from './ink.ts';
import { smooth } from './drying.ts';
import type { Overhang, Strike } from './obstacles.ts';
import { pendant, sheet } from './paint.ts';
import type { Spot } from './burst.ts';
import type { Point } from './flight.ts';

// One wet line runs around all the hanging tabs. For a tall dock keep
// the upright and the underside in separate, non-overlapping strips.
export function tiles(path: Contour, roof = 0, viewport?: number) {
	const top = Math.floor(Math.max(path.top - 26, roof));
	// The lower lip curves outward at both ends, including the few
	// visible pixels between an open dock and the window.
	const x = Math.max(viewport === undefined ? -Infinity : 0, Math.floor(path.left) - 28);
	const right = Math.min(viewport ?? Infinity, Math.ceil(path.right) + 28);
	if (right <= x) return [];
	const bottom = Math.ceil(Math.max(path.bottom, ...path.children.map(b => b.bottom))) + 48;
	const seam = Math.floor(path.bottom) - 16;
	if (!path.west || !path.east) {
		if (seam - top <= 84) return [{ x, y: top, width: right - x, height: bottom - top }];
		const width = 44 + Math.ceil(path.cap);
		return [
			{ x: path.west ? x : right - width, y: top, width, height: seam - top },
			{ x, y: seam, width: right - x, height: bottom - seam }
		];
	}
	// The bar is usually touched only at its ends. A tile allocates
	// pixels only when a wet patch reaches it. A straight section needs
	// just the thin band below it, even between two long hanging tabs.
	const areas = [];
	const span = 112;
	for (let a = x; a < right; a += span) {
		const b = Math.min(right, a + span);
		const plain = a > path.left + 32 && b < path.right - 32 &&
			!path.children.some(p => p.left < b + 32 && p.right > a - 32);
		const y = plain ? Math.floor(path.bottom) - 2 : top;
		const end = plain ? Math.ceil(path.bottom) + 48 : bottom;
		areas.push({ x: a, y, width: b - a, height: end - y });
	}
	return areas;
}

// When two banks meet inside a corner their normals converge. Pull
// the free surface towards the chord between them as the hollow fills.
// Use one projected profile for all tiles. Never smooth the bonded edge.
export function front({ points, shoulders }: Contour) {
	const x = new Float32Array(points.length), y = new Float32Array(points.length);
	function update(levels: Float32Array, low: number, high: number) {
		for (let i = low; i <= high; i++) {
			const p = points[i], h = Math.min(levels[i], p.limit);
			x[i] = p.x + h * p.nx;
			y[i] = p.y + h * p.ny;
		}
		for (const { from, to, r } of shoulders) {
			if (from < low || to > high) continue;
			let wet = levels[from];
			for (let i = from + 1; i <= to; i++) wet = Math.min(wet, levels[i]);
			const pull = smooth((wet / r - .36) / .68);
			if (!pull) continue;
			const a = points[from], b = points[to];
			const dx = x[to] - x[from], dy = y[to] - y[from];
			// Project the chord onto the endpoint tangents. A cubic with
			// those slopes meets the two lobes without a kink or a loop.
			const start = Math.max(0, dx * a.ny - dy * a.nx);
			const end = Math.max(0, dx * b.ny - dy * b.nx);
			for (let i = from + 1; i < to; i++) {
				const t = (i - from) / (to - from), u = 1 - t;
				const m = t * t * (1 + 2 * u), s = u * u * t * start, e = t * t * u * end;
				x[i] += pull * (x[from] + m * dx + s * a.ny - e * b.ny - x[i]);
				y[i] += pull * (y[from] + m * dy - s * a.nx + e * b.nx - y[i]);
			}
		}
	}
	return { x, y, update };
}

function matches(a: Overhang, b: Overhang) {
	return a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom &&
		a.round === b.round && a.shoulder === b.shoulder && a.outside === b.outside;
}

export function panelInk(root: Overhang, blocks: readonly Overhang[], roof: number, host: HTMLElement, tint: string) {
	const path = contour(root, blocks, roof);
	const { points, along } = path;
	const ink = new InkLine(0, path.length, Math.random, path);
	const skin = front(path);
	const layers = tiles(path, roof, innerWidth).map(area => {
		let first = Infinity, last = -1;
		// Adjacent tiles share the same samples at the cut, including
		// room for the largest bulge and the controls of the spline.
		for (let i = 0; i < points.length; i++) {
			const { x, y } = points[i];
			if (x + 32 < area.x || x - 32 > area.x + area.width ||
				y + 50 < area.y || y - 30 > area.y + area.height) continue;
			first = Math.min(i, first);
			last = i;
		}
		return { first, last, area, film: sheet('panel', host, undefined, area),
			x: 0, y: 0, w: 0, h: 0 };
	});
	const bottom = Math.max(path.bottom, ...path.children.map(b => b.bottom));

	function skim(x: number, y: number, to: Point, radius: number, now: number) {
		const reach = radius + 26;
		if (to.y > bottom + reach || to.x < path.left - reach || to.x > path.right + reach) return false;
		const end = along(to.x, to.y);
		const p = points[Math.round(end / spacing)];
		const gap = Math.hypot(to.x - p.x, to.y - p.y) - radius;
		return gap >= 0 && gap < 26 && ink.skim(along(x, y), end, gap, now);
	}

	function dab(hit: Strike, r: number, now: number, previous?: Strike) {
		const at = along(hit.x, hit.y);
		if (previous?.block && (previous.block.parent ?? previous.block) === (hit.block?.parent ?? hit.block)) {
			const from = along(previous.x, previous.y);
			if (Math.abs(at - from) < 1) return;
			if (Math.abs(at - from) <= 48 + 1.4 * Math.hypot(previous.x - hit.x, previous.y - hit.y)) {
				ink.stroke(from, at, now);
				return;
			}
		}
		ink.impact(at, 4 * r, 1.75 * r, 0, now);
	}

	// At the top the body can touch two faces at once. The film
	// wicks round the lip and meets a matching mark on the ceiling.
	const pressed = [-Infinity, -Infinity];
	function squeeze(hit: Strike, now: number) {
		if (hit.block?.parent || path.top - roof > 10 || Math.abs(hit.nx) < .93) return false;
		const left = hit.nx < 0;
		const side = left ? 0 : 1;
		if (now - pressed[side] < 280) return false;
		pressed[side] = now;
		const at = path.cap + Math.min(root.round, 10);
		ink.impact(left ? at : path.length - at, 17, 12, 0, now);
		return true;
	}

	function same(block: Overhang, scene: readonly Overhang[]) {
		if (!matches(root, block)) return false;
		let i = 0;
		for (const lip of scene) if (lip.parent === block) {
			if (!path.children[i] || !matches(lip, path.children[i++])) return false;
		}
		return i === path.children.length;
	}

	function paint(now: number, release: (x: number, y: number, r: number) => void) {
		const { low, high, levels } = ink.sample(now, (at, length, r) => {
			const p = points[Math.round(at)];
			release(p.x, p.y + length, r);
		});
		if (high < low) return false;
		skin.update(levels, low, high);
		for (const layer of layers) {
			const start = Math.max(low, layer.first), end = Math.min(high, layer.last);
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for (let i = start; i <= end; i++) {
				if (levels[i] < .02) continue;
				const { x, y } = points[i];
				x0 = Math.min(x0, x, skin.x[i]); x1 = Math.max(x1, x, skin.x[i]);
				y0 = Math.min(y0, y, skin.y[i]); y1 = Math.max(y1, y, skin.y[i]);
			}
			for (const bead of ink.pendants.values()) {
				const i = Math.round(bead.at);
				if (i < start || i > end || bead.radius < .35) continue;
				const p = points[i];
				x0 = Math.min(x0, p.x - bead.radius * 1.7); x1 = Math.max(x1, p.x + bead.radius * 1.7);
				y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + bead.length + bead.radius);
			}
			const area = layer.area;
			if (x1 + 6 <= area.x || x0 - 6 >= area.x + area.width || y1 + 6 <= area.y || y0 - 6 >= area.y + area.height) {
				if (layer.w) layer.film.rest();
				layer.w = 0;
				continue;
			}
			const ctx = layer.film.open();
			if (!ctx) continue;
			if (layer.w) ctx.clearRect(layer.x, layer.y, layer.w, layer.h);
			layer.x = Math.max(area.x, Math.floor(x0 - 7));
			layer.y = Math.max(area.y, Math.floor(y0 - 7));
			layer.w = Math.min(area.x + area.width, Math.ceil(x1 + 7)) - layer.x;
			layer.h = Math.min(area.y + area.height, Math.ceil(y1 + 7)) - layer.y;
			ctx.globalAlpha = .96;
			ctx.fillStyle = tint;
			ctx.beginPath();
			// Round each end into the supporting path. Return along its
			// inner skin, overlapping the antialiased border by a pixel.
			for (let i = start; i <= end;) {
				if (levels[i] < .02) { i++; continue; }
				const first = Math.max(0, i - 1);
				while (i <= end && levels[i] >= .02) i++;
				const last = Math.min(points.length - 1, i);
				let px = points[first].x, py = points[first].y;
				ctx.moveTo(px, py);
				for (let j = first; j <= last; j++) {
					const dry = j < low || j > high;
					const cx = dry ? points[j].x : skin.x[j], cy = dry ? points[j].y : skin.y[j];
					ctx.quadraticCurveTo(px, py, .5 * (px + cx), .5 * (py + cy));
					px = cx; py = cy;
				}
				ctx.lineTo(px, py);
				for (let j = last; j >= first; j--) {
					const p = points[j];
					const seal = Math.min(1, levels[j], p.limit);
					ctx.lineTo(p.x - seal * p.nx, p.y - seal * p.ny);
				}
				ctx.closePath();
			}
			ctx.fill();
			for (const drop of ink.pendants.values()) {
				if (drop.radius < .35) continue;
				const i = Math.round(drop.at), p = points[i];
				if (i < start || i > end) continue;
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.scale(1, -1);
				pendant(ctx, 0, drop.radius, drop.length, drop.neck, levels[i]);
				ctx.restore();
			}
			ctx.fillStyle = 'white';
			for (let i = Math.max(low + 1, start); i < high && i <= end; i++) {
				const p = points[i], h = Math.min(p.limit, levels[i]);
				if (h < 5 || h <= levels[i - 1] || h < levels[i + 1]) continue;
				ctx.globalAlpha = Math.min(.44, (h - 5) * .085);
				ctx.beginPath();
				ctx.ellipse(p.x + (skin.x[i] - p.x) * .62, p.y + (skin.y[i] - p.y) * .62, 1.9, .72,
					Math.atan2(-p.nx, p.ny) - .24, 0, 2 * Math.PI);
				ctx.fill();
				i += 2;
			}
		}
		return true;
	}

	function burst(spots: Spot[], now: number) {
		const { low, high, levels } = ink.sample(now);
		for (let i = low; i <= high; i += 4) {
			const p = points[i];
			if (levels[i] > .1) spots.push({ x: p.x, y: p.y, nx: p.nx, ny: p.ny, depth: levels[i], tint });
		}
	}

	return { tint, ink, dab, same, paint, burst, skim, squeeze,
		depth: (hit: Strike) => ink.depthAt(along(hit.x, hit.y)),
		height(hit: Strike) {
			const at = along(hit.x, hit.y);
			return Math.min(ink.heightAt(at), points[Math.round(at / spacing)].limit);
		},
		close() { for (const layer of layers) layer.film.close(); }
	};
}
