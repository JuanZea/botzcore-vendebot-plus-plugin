import { dries, smooth } from './drying.ts';
import { clamp } from './flight.ts';
import { Ripples } from './ripples.ts';
import { Pendant } from './pendant.ts';

// Screen-space samples. Each surface keeps at most one deposit per cell,
// independent of the pointer frequency or the number of passes.
export const spacing = 4;
export const maxLife = 16_000;
const ceiling = 26;
const swell = 260;
const runLength = 48;
const maxReach = 9;
type Drop = {
	from: number; high: number; born: number; life: number; pass: number; kick: number;
	width: number; reach: number; duration: number; drift: number; push: number;
	slip: number; drained: number; settled: boolean; pendant?: Pendant;
};

// The front moves out quickly at first, then surface tension slows it.
function widthAt(drop: Drop, age: number) {
	const t = clamp(age / drop.duration, 0, 1);
	return drop.width + (drop.reach - drop.width) * (1 - (1 - t) ** 2);
}

// A stroke pushes the wet film ahead of the hand, even in a full pool.
// Retain the travelling front if a reversal arrives before it settles.
function driftAt(drop: Drop, age: number) {
	const t = clamp(age / drop.duration, 0, 1);
	return clamp(drop.drift * (1 - smooth(t * 3)) + drop.push * 6.75 * t * (1 - t) ** 2, -1, 1);
}

// A cohesive bead creeps over its full lifetime. The initial load yields
// faster than the thin residue, which stays stuck to the wall.
function slipped(drop: Drop, age: number) {
	const t = clamp((age - 90) / (drop.life - 90), 0, 1);
	const distance = Math.max(drop.slip, Math.min(runLength, 15 + 1.65 * drop.high) / spacing);
	return drop.slip + (distance - drop.slip) * (.17 * smooth(t * 2.5) + .83 * t);
}

function depth(drop: Drop, now: number, i: number) {
	const age = Math.max(0, now - drop.born);
	if (age < swell) {
		const t = age / swell;
		const spread = 1 - (1 - Math.min(1, t * 2)) ** 3;
		const lift = drop.kick * Math.sin(Math.PI * t) * (1 - t);
		return drop.from + (drop.high - drop.from) * spread + lift;
	}
	if (drop.pendant) {
		const t = Math.min(1, (age - swell) / (drop.life - swell));
		const drained = drop.high * t * (.42 + .58 * t);
		const delta = drained - drop.drained;
		if (delta > 0) {
			drop.pendant.feed(i, delta * spacing);
			drop.drained = drained;
		}
		return drop.high - drained;
	}
	return drop.high * (1 - smooth(2 * age / drop.life - 1));
}

export class InkLine {
	private readonly cells: (Drop | undefined)[] = [];
	private readonly levels: Float32Array;
	private readonly wetting: Float32Array;
	private readonly weights: Float32Array;
	private readonly waves = new Ripples();
	readonly pendants = new Map<number, Pendant>();
	private nextBead = -Infinity;
	private previousLow = 0;
	private previousEnd = 0;
	private frame?: { levels: Float32Array; low: number; high: number; peak: number; next: number; leftFlow: number; rightFlow: number };

	private pass = 0;
	private last = -Infinity;
	private way = 0;
	private tip = 0;
	private phase = 0;
	private low = Infinity;
	private high = -1;

	get next() {
		return this.frame?.next ?? -Infinity;
	}

	constructor(readonly start: number, readonly end: number, private readonly random = Math.random,
		private readonly surface: 'wall' | 'ceiling' | 'flat' = 'flat') {
		this.levels = new Float32Array(Math.max(0, Math.ceil((end - start) / spacing) + 1));
		// Small variations in adhesion gather mobile ink into rounded pools.
		// Keep them fixed for the lifetime of this wet surface.
		this.weights = new Float32Array(this.levels.length * (2 * maxReach + 1));
		this.wetting = new Float32Array(this.levels.length);
		let center = -this.random() * 9;
		while (center < this.levels.length + 9) {
			const radius = 4 + this.random() * 5;
			const strength = 1.2 + this.random() * 1.6;
			for (let i = Math.max(0, Math.ceil(center - radius)); i <= center + radius && i < this.levels.length; i++) {
				const d = (i - center) / radius;
				this.wetting[i] += strength * (1 - d * d) ** 2;
			}
			center += 9 + 10 * this.random();
		}
	}

	private add(i: number, now: number, amount: number, kick: number, push: number) {
		if (i < 0 || i >= this.levels.length || amount <= 0) return;
		const previous = this.cells[i];
		if (previous?.pass === this.pass) return;
		this.frame = undefined;
		const wet = previous && now < previous.born + previous.life ? previous : undefined;
		const from = wet ? depth(wet, now, i) : 0;
		let pendant: Pendant | undefined;
		if (this.surface === 'ceiling') {
			const bin = Math.floor(i / 26);
			pendant = this.pendants.get(bin);
			if (!pendant) {
				pendant = new Pendant(now, this.random());
				this.pendants.set(bin, pendant);
			}
		}
		// Keep the momentum of a second pass before the first has spread.
		const base = wet && now - wet.born < swell ? Math.max(from, wet.high) : from;
		const gain = amount * (.86 + .28 * this.random()) * Math.max(0, 1 - base / ceiling);
		const high = Math.min(ceiling, base + gain);
		const life = wet ? Math.min(maxLife, wet.life + 650 + 850 * this.random() + 95 * gain) : dries + (pendant?.delay ?? 0);
		pendant?.extend(now + life);
		const slip = wet && this.surface === 'wall' ? slipped(wet, now - wet.born) : 0;
		const width = wet ? widthAt(wet, now - wet.born) : 1;
		const drift = wet ? driftAt(wet, now - wet.born) : 0;
		const reach = 1.45 + (maxReach - 1.45) * smooth((high - 3) / 20);
		const duration = swell + 750 * smooth((high - 9) / 14);
		this.cells[i] = { born: now, life, from, high, pass: this.pass, kick: Math.min(kick, high, ceiling - high),
			width, reach, duration, drift, push, slip, pendant, drained: 0, settled: false };
		this.low = Math.min(this.low, i);
		this.high = Math.max(this.high, i);
	}

	skim(a: number, b: number, gap: number, now: number) {
		const way = Math.sign(b - a);
		if (!way || gap > ceiling || this.high < this.low) return false;
		const first = Math.round((a - this.start) / spacing);
		const last = Math.round((b - this.start) / spacing);
		let moved = false;
		for (let i = first; way * (last - i) >= 0; i += way) {
			if (this.waves.touch(this.levels, i, way, gap, now)) moved = true;
		}
		if (moved) this.frame = undefined;
		return moved;
	}

	stroke(a: number, b: number, now: number) {
		const way = Math.sign(b - a);
		if (!way) return;
		if (this.way !== way || now - this.last > 160 || Math.abs(a - this.tip) > 12) {
			this.pass++;
			this.phase = this.random() * Math.PI * 2;
		}
		this.last = now;
		this.tip = b;
		this.way = way;
		const first = Math.round((a - this.start) / spacing);
		const last = Math.round((b - this.start) / spacing);
		for (let i = first; way * (last - i) >= 0; i += way) {
			if (this.waves.touch(this.levels, i, way, 0, now)) this.frame = undefined;
			const x = i * spacing;
			const crest = Math.max(0, Math.sin(x / 11 + this.phase) + .3 * Math.sin(x / 6)) ** 3;
			this.add(i, now, 2.8 + .75 * Math.sin(x / 19) + 3.5 * crest, .65, way);
		}
	}

	impact(at: number, span: number, rise: number, lean: number, now: number) {
		this.pass++;
		this.way = 0;
		// A large hit has a compact core. The rest of its footprint develops
		// as it runs outward, without moving the impact away from the edge.
		const reach = Math.min(span * 2, 24 + span * 1.05);
		const middle = clamp(at, this.start, this.end);
		const left = middle - reach * (.5 - .12 * lean);
		const phase = this.random() * Math.PI * 2;
		if (reach < 1) return;
		const first = Math.max(0, Math.ceil((left - this.start) / spacing));
		const last = Math.min(this.levels.length - 1, Math.floor((left + reach - this.start) / spacing));
		for (let i = first; i <= last; i++) {
			const x = this.start + i * spacing;
			const t = (x - middle) / (x < middle ? middle - left : left + reach - middle);
			const cap = Math.max(0, 1 - t * t);
			const high = rise * cap * (.58 + .3 * cap + .16 * Math.cos(t * 7 + phase) + .08 * Math.sin(t * 13));
			this.add(i, now, high, high * .95, clamp(lean + t * .55, -1, 1));
		}
	}

	// Spread each deposit through a compact kernel. Normalize *before*
	// trimming at the ends, so any liquid beyond the support can spill.
	private spread(i: number, h: number, drop: Drop, age: number) {
		const still = age >= drop.duration;
		const radius = still ? drop.reach : widthAt(drop, age);
		const mobile = h * (.38 + .55 * smooth(h / 15));
		this.levels[i] += h - mobile;
		const n = Math.floor(radius);
		const offset = i * (2 * maxReach + 1) + maxReach;
		// A settled footprint keeps its weights even as it drains or dries.
		if (!drop.settled) {
			const pull = smooth((radius - 1) / 5);
			const drift = still ? 0 : driftAt(drop, age);
			let total = 0;
			for (let j = -n; j <= n; j++) {
				const d = j / radius;
				const slope = 1 - d * d;
				const adhesion = this.wetting[i + j] ?? 1;
				const direction = 1 + d * drift;
				const weight = slope * slope * direction * direction * (1 + pull * (adhesion - .88));
				this.weights[offset + j] = weight;
				total += weight;
			}
			const scale = 1 / total;
			for (let j = -n; j <= n; j++) this.weights[offset + j] *= scale;
			drop.settled = still;
		}
		for (let j = -n; j <= n; j++) {
			const amount = this.weights[offset + j] * mobile;
			if (i + j < 0) this.leftFlow += amount;
			else if (i + j >= this.levels.length) this.rightFlow += amount;
			else this.levels[i + j] += amount;
		}
		return n;
	}

	private leftFlow = 0;
	private rightFlow = 0;

	// The renderer can sleep until the first wet cell starts drying.
	sample(now: number, release?: (at: number, length: number, radius: number) => void) {
		if (this.frame && now < this.frame.next) return this.frame;
		const wall = this.surface === 'wall';
		let next = Infinity, low = Infinity, high = -1, peak = 0;
		let start = Infinity, end = -1;
		// Keep wet cells anchored where they were deposited. Redistribute a
		// fraction along the wall at paint time, independent of frame rate.
		this.levels.fill(0, this.previousLow, this.previousEnd);
		this.leftFlow = this.rightFlow = 0;
		for (let i = this.low; i <= this.high; i++) {
			const drop = this.cells[i];
			if (!drop) continue;
			const age = now - drop.born;
			const h = depth(drop, now, i);
			if (age >= drop.life) {
				this.cells[i] = undefined;
				continue;
			}
			let resting = h;
			if (wall) {
				const travel = slipped(drop, age);
				const tip = Math.min(this.levels.length - 1, i + travel);
				const share = .84 * travel / (3.2 + travel);
				resting = h * (1 - share);
				// A thin film connects the moving bead to the original pool.
				const film = h * share * .24 / Math.max(1, tip - i);
				for (let j = i; j < tip; j++) this.levels[j] += film * Math.min(1, tip - j);
				const j = Math.floor(tip);
				const bead = h * share * (1 - .24 * Math.min(1, tip - i));
				this.levels[j] += bead * (1 - (tip - j));
				if (tip > j) this.levels[j + 1] += bead * (tip - j);
			}
			const n = this.spread(i, resting, drop, age);
			start = Math.min(start, i - n);
			end = Math.max(end, i + n);
			low = Math.min(i, low);
			high = i;
			next = Math.min(next, wall || drop.pendant || age < drop.duration ? now : drop.born + drop.life / 2);
		}
		this.low = low;
		this.high = high;
		if (high >= low) {
			low = Math.max(0, start);
			high = Math.min(this.levels.length - 1, wall ? Math.max(end, high + Math.ceil(runLength / spacing)) : end);
		}
		this.previousLow = high >= low ? low : 0;
		this.previousEnd = high + 1;
		if (this.waves.apply(this.levels, now) && high >= low) next = now;
		for (let i = low; i <= high; i++) {
			// A soft shoulder accommodates a heavy deposit without slicing
			// off adjacent peaks at the same height.
			const h = this.levels[i];
			const edge = Math.min(i, this.levels.length - 1 - i);
			const taper = .16 + .84 * smooth((edge + .5) / (1.4 + .14 * h));
			this.levels[i] = taper * h / Math.sqrt(1 + (h / ceiling) ** 2);
			peak = Math.max(peak, this.levels[i]);
		}
		for (const [key, bead] of this.pendants) {
			const state = bead.advance(now, this.levels, this.nextBead, release);
			if (state === 'released' || state === 'last') this.nextBead = now + 660;
			if (state === 'last' || state === 'empty') {
				this.pendants.delete(key);
				continue;
			}
			if (state === 'waiting') next = Math.min(next, this.nextBead);
			if (bead.radius > 0) {
				low = Math.min(low, Math.floor(bead.at));
				high = Math.max(high, Math.ceil(bead.at));
				peak = Math.max(peak, bead.length + bead.radius);
			}
		}
		this.frame = { levels: this.levels, low, high, peak, next, leftFlow: this.leftFlow, rightFlow: this.rightFlow };
		return this.frame;
	}
}
