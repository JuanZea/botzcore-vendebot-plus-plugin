import { pace } from '../pace.ts';
import { clamp, type Point, type Surface } from './flight.ts';
import { smooth } from './drying.ts';
import { type InkLine, spacing } from './ink.ts';

// The raised tab has its own support. The rail only needs room for
// its 26px film, plus antialiasing and a small clearance.
export const railHeight = 32;
const joinAngle = Math.asin(.6);

/** A surface to draw on, of that kind, which takes no part in the page but to be seen. */
export function blank(kind: string, style: Record<string, string>) {
	const canvas = document.createElement('canvas');
	canvas.setAttribute('aria-hidden', 'true');
	canvas.dataset.splash = kind;
	Object.assign(canvas.style, { pointerEvents: 'none' }, style);
	return canvas;
}

export function sized(canvas: HTMLCanvasElement, wide: number, tall: number, limit = 2) {
	// CRM: en un equipo que no llega (pace.ts), menos nitidez: es lo que más cuesta y lo que menos se nota.
	const dpi = Math.min(pace.slow ? 1.25 : limit, window.devicePixelRatio || 1);
	canvas.width = Math.round(wide * dpi);
	canvas.height = Math.round(tall * dpi);
	Object.assign(canvas.style, { width: wide + 'px', height: tall + 'px' });
	return dpi;
}

/** Takes it away and gives back what it held at once, rather than whenever it is collected. */
export function scrap(canvas: HTMLCanvasElement) {
	canvas.remove();
	canvas.width = canvas.height = 0;
}

// The tab yields on impact with an independent CSS spring. Attach the
// wet skin to it so both share even the intermediate subpixel poses.
export function onTab(button: HTMLElement, left: number, at: number) {
	const margin = 2;
	const canvas = blank('tab', {
		position: 'absolute', zIndex: '-1',
		left: -(margin + button.clientLeft) + 'px', top: -(32 + button.clientTop) + 'px'
	});
	const dpi = sized(canvas, button.offsetWidth + 2 * margin, 36);
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	ctx.setTransform(dpi, 0, 0, dpi, (margin - left) * dpi, (32 - at) * dpi);
	button.append(canvas);
	return ctx;
}

// The film is bounded at 26px. Only the ceiling needs extra space for
// hanging beads. Keep page coordinates in the solver and translate once
// when allocating a strip instead of compositing a screen-sized texture.
type Edge = Exclude<Surface, 'perch'>;
export function band(edge: Edge, at: number, width: number, height: number) {
	const depth = edge === 'ceiling' ? 49 : 29;
	const side = edge === 'left' || edge === 'right';
	const offset = edge === 'left' || edge === 'ceiling' ? Math.floor(at) - 1 : Math.ceil(at) - depth + 1;
	return side ? { x: offset, y: 0, width: depth, height } : { x: 0, y: offset, width, height: depth };
}

export function sheet(kind: 'trail' | 'panel' | 'rail', host: HTMLElement, edge?: Edge, tile?: ReturnType<typeof band>) {
	const rail = kind === 'rail' ? host : undefined;
	let canvas: HTMLCanvasElement | undefined;
	let ctx: CanvasRenderingContext2D | null = null;
	let wide = 0, tall = 0, left = 0, top = 0;
	return {
		open(at = 0) {
			if (ctx && canvas?.isConnected) return ctx;
			canvas ??= blank(kind, rail ? { position: 'absolute', left: '0', bottom: '0' } : { position: 'fixed', zIndex: '3' });
			const area = tile ?? (edge ? band(edge, at, innerWidth, innerHeight)
				: { x: 0, y: 0, width: rail ? rail.clientWidth : innerWidth, height: rail ? railHeight : innerHeight });
			if (!ctx || wide !== area.width || tall !== area.height || left !== area.x || top !== area.y) {
				({ x: left, y: top, width: wide, height: tall } = area);
				const dpi = sized(canvas, wide, tall);
				if (!rail) {
					canvas.style.left = left + 'px';
					canvas.style.top = top + 'px';
				}
				ctx = canvas.getContext('2d');
				ctx?.setTransform(dpi, 0, 0, dpi, -left * dpi, -top * dpi);
			}
			if (ctx && !canvas.isConnected) host.append(canvas);
			return ctx ?? undefined;
		},
		rest() {
			if (!canvas?.isConnected) return;
			ctx?.clearRect(left, top, wide, tall);
			canvas?.remove();
		},
		close() {
			if (canvas) scrap(canvas);
			canvas = undefined;
			ctx = null;
		}
	};
}

// Match the small tile's density on a phone. For a large spread aim
// for two megapixels, keeping at least one pixel per CSS pixel.
export function sprayLimit(width: number, height: number) {
	return clamp(Math.sqrt(2_000_000 / (width * height)), 1, 2);
}

// A single drip, or a handful leaving the same point, rarely needs the
// whole window. Move one tile in steps and expand only once if a burst
// scatters across the page. Never resize a canvas on every frame.
export function spray(host: HTMLElement, ceiling: () => number) {
	const side = 224, pad = 40; // room for the widest dab and highlights
	let canvas: HTMLCanvasElement | undefined;
	let ctx: CanvasRenderingContext2D | null = null;
	let left = 0, top = 0, dpi = 1;
	let wide = false;
	return {
		open(drops: readonly Point[], dabs: readonly Point[], flash: Point | undefined, burst: boolean) {
			const roof = Math.floor(ceiling());
			if (wide && canvas && ctx && top === roof) {
				if (!canvas.isConnected) host.append(canvas);
				return ctx;
			}
			let x0 = flash?.x ?? Infinity, x1 = flash?.x ?? -Infinity;
			let y0 = flash?.y ?? Infinity, y1 = flash?.y ?? -Infinity;
			for (const group of [drops, dabs]) for (const { x, y } of group) {
				x0 = Math.min(x0, x); x1 = Math.max(x1, x);
				y0 = Math.min(y0, y); y1 = Math.max(y1, y);
			}
			wide ||= burst || Math.max(x1 - x0, y1 - y0) > side - 2 * pad;
			if (!canvas || wide) {
				canvas ??= blank('drip', { position: 'fixed', left: '0', top: '0', zIndex: '3' });
				const cap = wide ? sprayLimit(innerWidth, innerHeight) : 2;
				// Keep the same density but skip the header. The physics
				// and all dirty bounds remain in viewport coordinates.
				dpi = sized(canvas, wide ? innerWidth : side, wide ? innerHeight - roof : side, cap);
				if (wide) canvas.style.top = roof + 'px';
				ctx = canvas.getContext('2d');
			}
			if (!ctx) return;
			if (wide || !canvas.isConnected || x0 < left + pad || x1 > left + side - pad || y0 < top + pad || y1 > top + side - pad) {
				if (!wide && canvas.isConnected) ctx.clearRect(left, top, side, side);
				left = wide ? 0 : Math.round((x0 + x1 - side) / 2);
				top = wide ? roof : Math.round((y0 + y1 - side) / 2);
				ctx.setTransform(dpi, 0, 0, dpi, -left * dpi, -top * dpi);
				canvas.style.transform = wide ? 'none' : `translate3d(${left}px,${top}px,0)`;
				if (!canvas.isConnected) host.append(canvas);
			}
			return ctx;
		},
		rest() {
			if (!canvas?.isConnected) return;
			ctx?.clearRect(left, top, canvas.width / dpi, canvas.height / dpi);
			canvas.remove();
		},
		close() {
			if (canvas) scrap(canvas);
			canvas = undefined;
			ctx = null;
			wide = false;
		}
	};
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

// A loaded lip first narrows on its straight section. When the neck
// breaks, the upper end reels around the curve while gravity takes the
// lower end to the pool. With no pool it becomes a free drop instead.
export const growth = 560;
export const drainStart = .62;
export const lastDrop = .84;
const slideStart = .42;
const hangStart = 780, hangTime = 120;

// A neighbouring corner can be active while this one is still.
// Once filled, a shoulder only moves as the pool below it rises.
// A free tip hangs, releases, then rests until its neck narrows.
export function runoffWait(age: number, life: number, raised: boolean, pooling: boolean) {
	if (age < growth) return 0;
	const untilDrain = life * drainStart - age;
	if (untilDrain <= 0) return Math.min(1000 / 30, Math.max(0, life - age));
	if (raised) return pooling && age < 1020 ? 0 : untilDrain;
	if (age < hangStart) return hangStart - age;
	return age < hangStart + hangTime ? 0 : untilDrain;
}

// The closing neck pulls the lower bead down the wall. It leaves at
// the speed of that slide rather than restarting from rest in midair.
export function runoffSlide(load: number, drying: number) {
	const t = clamp((drying - slideStart) / (lastDrop - slideStart), 0, 1);
	return (3 + 4.8 * load) * t * t;
}

export function releaseAt(load: number, lasts: number) {
	const slide = runoffSlide(load, lastDrop);
	const seconds = (lastDrop - slideStart) * (1 - drainStart) * lasts / 1000;
	return { slide, vy: 2 * slide / seconds };
}

export function runoffShape(r: number, far: number, drying: number) {
	const arc = Math.PI * r * .5;
	const pinch = smooth(drying / .32);
	const pull = smooth((drying - .32) / .68);
	const split = far * .36;
	const reach = (arc + split) * (1 - pull);
	const down = Math.max(0, reach - arc);
	const bend = Math.min(Math.PI / 2, reach / Math.max(.01, r));
	const sink = smooth((drying - .32) / (lastDrop - .32));
	return { pinch, pull, down, bend, sink, tail: split + (far - split) * sink };
}

export function runoff(ctx: CanvasRenderingContext2D, r: number, far: number, age: number, load: number,
	drying: number, raised: boolean, pool = 0, inlet = 14) {
	const arc = Math.PI * r * .5;
	const reach = (arc + far) * smooth(age / growth);
	const down = clamp(reach - arc, 0, far);
	const size = (1.75 + 1.8 * load) * smooth(age / 125);
	const strand = drying > 0 ? runoffShape(r, far, drying) : undefined;
	const pull = strand?.pull ?? 0;
	const bend = strand?.bend ?? Math.min(Math.PI / 2, reach / Math.max(.01, r));
	const thick = size * (1 - pull * pull);
	const seal = Math.min(r, 1.85, thick);
	const angle = -Math.PI / 2 - bend;
	ctx.beginPath();
	ctx.moveTo(r + inlet * (1 - pull), 0);
	ctx.quadraticCurveTo(r + inlet * .44 * (1 - pull), -thick, r, -thick);
	ctx.arc(r, r, r + thick, -Math.PI / 2, angle, true);
	if (down > 0) {
		const slide = raised || !strand ? 0 : runoffSlide(load, drying);
		const foot = r + down + slide;
		const hang = (1 - smooth((age - hangStart) / hangTime)) * smooth(down / 10);
		const radius = size * (.61 + .62 * hang);
		const contactRange = raised ? Math.min(7, pool) + 1.4 * radius : 0;
		const contact = contactRange ? smooth(1 - (far - down) / contactRange) : 0;
		const depth = Math.min(down * .48, 2 + pool) * contact;
		const split = strand?.down ?? down * .36;
		const join = r + split;
		const neck = size * .83 * (1 - (strand?.pinch ?? 0));
		if (split > 0) {
			const tip = neck + thick * smooth(pull / .12);
			const inner = Math.min(seal, tip);
			ctx.bezierCurveTo(-thick, r + split * .55, -tip, join - split * .4, -tip, join);
			ctx.quadraticCurveTo((inner - tip) * .5, join + (tip + inner) * smooth(pull / .12), inner, join);
			ctx.lineTo(seal, r);
		} else {
			// The rounded end follows the tangent as it reels back around
			// the corner. Keep it attached even after the straight leg dries.
			const nx = -Math.sin(bend), ny = -Math.cos(bend);
			const middle = r + (thick - seal) * .5;
			ctx.quadraticCurveTo(r + nx * middle + ny * (thick + seal), r + ny * middle - nx * (thick + seal),
				r + nx * (r - seal), r + ny * (r - seal));
		}
		ctx.arc(r, r, r - seal, angle, -Math.PI / 2);
		ctx.closePath();
		const sink = strand?.sink ?? 0;
		if (sink < 1) {
			const y = r + (strand?.tail ?? split) + slide * sink;
			const end = foot - depth * (1 - sink);
			const stem = size * (1 - sink);
			// A slight overlap keeps antialiasing from drawing a seam
			// while the two parts of the neck are still attached.
			ctx.moveTo(-neck, y - Math.min(.6, neck));
			ctx.bezierCurveTo(-neck, y + (end - y) * .52, -stem * .76, end - (end - y) * .26, -stem, end);
			if (contact) {
				const lip = r + far + .7;
				const width = (size + 7.5 * contact) * (1 - sink);
				ctx.bezierCurveTo(-stem * 1.2, lip - depth * .66 * (1 - sink), -width * .8, lip, -width, lip);
				ctx.lineTo(Math.min(1.85, stem), lip);
			} else {
				ctx.bezierCurveTo(-stem - radius * (1 - sink), foot + 2 * radius * (1 - sink),
					Math.min(1.85, stem), foot + 2 * radius * (1 - sink), Math.min(1.85, stem), foot);
			}
			ctx.lineTo(Math.min(1.85, neck), y - Math.min(.6, neck));
			ctx.closePath();
			if (!raised && strand) {
				const bead = runoffBead(load) * smooth(drying / .62);
				ctx.moveTo(-1.3 + bead, foot + 2);
				ctx.arc(-1.3, foot + 2, bead, 0, -Math.PI * 2, true);
			}
		}
	} else {
		ctx.arc(r, r, r - seal, angle, -Math.PI / 2);
		ctx.closePath();
	}
	ctx.fill();
}

export const runoffBead = (load: number) => 1.35 + load * 1.75;

export function pendant(ctx: CanvasRenderingContext2D, cx: number, r: number, length: number, neck: number, depth: number) {
	const y = -length;
	const join = y + .6 * r;
	const root = Math.max(join, -depth * .6);
	const pinch = Math.min(root, join + r);
	ctx.beginPath();
	ctx.moveTo(cx - 1.65 * r, 0);
	ctx.bezierCurveTo(cx - neck, root, cx - neck, pinch, cx - .8 * r, join);
	ctx.arc(cx, y, r, Math.PI - joinAngle, 2 * Math.PI + joinAngle);
	ctx.bezierCurveTo(cx + neck, pinch, cx + neck, root, cx + 1.65 * r, 0);
	ctx.fill();
}

export function paintFilm(ctx: CanvasRenderingContext2D, ink: InkLine, frame: ReturnType<InkLine['sample']>,
	surface: Surface, at: number, tint: string, raised: boolean) {
	const { low, high, levels, peak } = frame;
	const x = (i: number) => ink.start + i * spacing;
	const rect = patch(surface, at, x(low), x(high), peak);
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
		if (!first && surface !== 'perch') ctx.lineTo(left, -levels[first]);
		else ctx.quadraticCurveTo(left + 1, -levels[first] * .55, px(first), -levels[first] * .72);
		let prev = px(first);
		for (let j = first; j < last; j++) {
			const next = px(j + 1);
			ctx.quadraticCurveTo(prev, -levels[j], (prev + next) / 2, -(levels[j] + levels[j + 1]) / 2);
			prev = next;
		}
		if (last === levels.length - 1 && surface !== 'perch') {
			ctx.quadraticCurveTo(px(last), -levels[last], right, -levels[last]);
			ctx.lineTo(right, 0);
		} else {
			ctx.quadraticCurveTo(px(last), -levels[last], right - 1, -levels[last] * .35);
			ctx.quadraticCurveTo(right, -levels[last] * .18, right, 0);
		}
		if (raised) {
			// Cross the button's one-pixel border and merge into its
			// inner rim. Taper this overlap away with the last wet cells.
			for (let j = last; j >= first; j--) {
				const seal = Math.min(1.6, levels[j] * .75);
				ctx.lineTo(px(j), seal);
				// A flat, saturated stretch needs just its two ends.
				if (seal === 1.6 && j > first && levels[j - 1] * .75 >= 1.6) {
					do j--; while (j > first && levels[j - 1] * .75 >= 1.6);
					ctx.lineTo(px(j), seal);
				}
			}
		}
		ctx.closePath();
	}
	ctx.fill();
	for (const bead of ink.pendants.values()) {
		if (bead.radius >= .35) pendant(ctx, x(bead.at), bead.radius, bead.length, bead.neck, levels[Math.round(bead.at)]);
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
	return rect;
}
