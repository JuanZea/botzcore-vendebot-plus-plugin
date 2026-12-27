import { pacer, smooth } from './drying.ts';
import { clamp, type Point } from './flight.ts';

type Bead = Point & { spread: number; depth: number; born: number; life: number; phase: number };
type Sample = Point & { nx: number; ny: number };

// Sample the actual perimeter once, with inward normals. The tab's bottom
// opens onto the composer. Its other three edges are one continuous path.
export function rim(width: number, height: number, round: number, circle: boolean) {
	const r = circle ? height / 2 : Math.min(round, height / 2, width / 2);
	const side = height - r, arc = Math.PI * r / 2, flat = width - 2 * r;
	const length = circle ? 2 * Math.PI * r : 2 * (side + arc) + flat;
	const count = Math.ceil(length);
	return Array.from({ length: count + 1 }, (_, i): Sample => {
		const s = length * i / count;
		const normal = (cx: number, cy: number, angle: number) => {
			const nx = -Math.cos(angle), ny = -Math.sin(angle);
			return { x: cx - nx * r, y: cy - ny * r, nx, ny };
		};
		if (circle) return normal(r, r, s / r);
		const left = s < length / 2;
		const d = left ? s : length - s;
		if (d < side) return { x: left ? 0 : width, y: height - d, nx: left ? 1 : -1, ny: 0 };
		if (d < side + arc) return normal(left ? r : width - r, r, left ? Math.PI + (d - side) / r : -(d - side) / r);
		return { x: r + s - side - arc, y: 0, nx: 0, ny: 1 };
	});
}

// Superimpose depth, never opacity. Even a saturated edge leaves the
// icon, label and counter inside a dry channel.
export function thickness(path: Sample[], beads: Bead[], now: number, circle: boolean, levels: Float64Array) {
	levels.fill(0);
	for (const drop of beads) {
		// Every sample on the perimeter sees the same age, radius and
		// slide. Compute those just once per deposit, even on long tabs.
		const age = Math.max(0, now - drop.born);
		const spread = 1 - (1 - clamp(age / 220, 0, 1)) ** 3;
		const dry = 1 - smooth((age / drop.life - .64) / .36);
		if (!dry || !spread) continue;
		const run = smooth((age - 90) / 1250);
		const shift = run * (circle ? 2 : 4);
		const radius = drop.spread * (.44 + .56 * spread) * (.5 + .5 * dry);
		const radius2 = radius * radius, depth = drop.depth * spread * dry;
		for (let i = 0; i < path.length; i++) {
			const sample = path[i];
			const dx = sample.x - drop.x;
			if (Math.abs(dx) >= radius) continue;
			const dy = sample.y - drop.y - shift * Math.abs(sample.nx);
			const distance = (dx * dx + dy * dy) / radius2;
			if (distance >= 1) continue;
			const wave = Math.cos((dx + dy) * .49 + drop.phase);
			const lip = .58 + .32 * wave + .1 * Math.cos(dx - dy);
			levels[i] += depth * (1 - distance) ** 1.45 * lip * (1 + run * .3 * wave);
		}
	}
	for (let i = 0; i < levels.length; i++) {
		if (!levels[i]) continue;
		const limit = circle ? 5.3 : 5.7 + Math.abs(path[i].nx) * 1.7;
		levels[i] = limit * Math.tanh(levels[i] / limit);
	}
}

export function wetRim(control: HTMLElement, circle: boolean, tint: string) {
	const width = control.clientWidth, height = control.clientHeight;
	const round = parseFloat(getComputedStyle(control).borderTopLeftRadius) || 0;
	const path = rim(width, height, round, circle);
	const levels = new Float64Array(path.length);
	const canvas = document.createElement('canvas');
	canvas.dataset.botStain = '';
	canvas.setAttribute('aria-hidden', 'true');
	Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%',
		borderRadius: 'inherit', pointerEvents: 'none', zIndex: '-1' });
	const dpi = Math.min(2, devicePixelRatio || 1);
	canvas.width = Math.ceil(width * dpi);
	canvas.height = Math.ceil(height * dpi);
	const ctx = canvas.getContext('2d');
	ctx?.scale(dpi, dpi);
	const beads: Bead[] = [];
	function clear() {
		loop.stop();
		canvas.remove();
		beads.length = 0;
	}
	const loop = pacer(now => {
		let next = Infinity;
		for (let i = beads.length - 1; i >= 0; i--) {
			const bead = beads[i], age = now - bead.born;
			if (age >= bead.life) beads.splice(i, 1);
			else if (age < 220) next = now;
			else {
				const dry = bead.born + .64 * bead.life;
				next = Math.min(next, age >= 1340 && now < dry ? dry : now + 1000 / 30);
			}
		}
		if (!ctx || !control.isConnected || !beads.length) { clear(); return Infinity; }
		ctx.clearRect(0, 0, width, height);
		thickness(path, beads, now, circle, levels);
		ctx.fillStyle = tint;
		ctx.beginPath();
		// Keep one dry point at each end so the lip tapers to the rim.
		for (let i = 0; i < path.length;) {
			if (!levels[i]) { i++; continue; }
			const start = Math.max(0, i - 1);
			while (i < path.length && levels[i]) i++;
			const end = Math.min(path.length - 1, i);
			ctx.moveTo(path[start].x, path[start].y);
			for (let j = start + 1; j <= end; j++) ctx.lineTo(path[j].x, path[j].y);
			for (let j = end; j >= start; j--) {
				const p = path[j];
				ctx.lineTo(p.x + p.nx * levels[j], p.y + p.ny * levels[j]);
			}
			ctx.closePath();
		}
		ctx.fill();
		ctx.fillStyle = 'rgba(255,255,255,.52)';
		for (let i = 1; i < path.length - 1; i++) {
			const h = levels[i], p = path[i];
			if (h < 3.8 || h <= levels[i - 1] || h < levels[i + 1]) continue;
			ctx.beginPath();
			ctx.ellipse(p.x + p.nx * (h - 1.4), p.y + p.ny * (h - 1.4), 1.2, .48, Math.atan2(-p.nx, p.ny), 0, 2 * Math.PI);
			ctx.fill();
			i += 7;
		}
		return next;
	});
	return {
		clear, control, width, height, tint,
		add(x: number, y: number, force: number) {
			if (!canvas.isConnected) control.prepend(canvas);
			const now = performance.now();
			// Rewet nearby lobes in place to keep their outline stable during
			// repeated passes. Distant marks retain their own drying times.
			const near = beads.find(b => Math.hypot(x - b.x, y - b.y) < 6 && now - b.born < .64 * b.life);
			if (near) {
				const age = Math.min(now - near.born, 1340);
				near.born = now - age;
				near.life = Math.min(16000, near.life + 800);
				near.depth = Math.min(14, near.depth + 1.5 * force);
				near.spread = Math.min(circle ? 16 : 26, near.spread + force);
				loop.wake();
				return;
			}
			if (beads.length >= 12) beads.shift();
			beads.push({ x, y, born: now, depth: 4 + 7 * force, spread: (circle ? 8 : 12) + force * (circle ? 6 : 12),
				life: 8700 + 2400 * force + Math.random() * 1800, phase: Math.random() * Math.PI * 2 });
			loop.wake();
		},
		spots(): Point[] {
			if (!control.isConnected || !beads.length) return [];
			const box = control.getBoundingClientRect();
			return beads.map(p => ({ x: box.left + p.x, y: box.top + p.y }));
		}
	};
}
