import { smooth } from './drying.ts';

const lifetime = 860;
const count = 8;

// Sample in space, not once per pointer event. Each pulse moves some of
// the existing film forward and a smaller part back into the trough.
export class Ripples {
	private readonly pulses: { at: number; way: number; born: number; strength: number }[] = [];
	private last = -Infinity;
	private cursor = 0;

	touch(levels: Float32Array, at: number, way: number, gap: number, now: number) {
		const depth = levels[at];
		if (!(depth > gap + .25) || !way) return false;
		const last = this.pulses[(this.cursor + count - 1) % count];
		if (last && last.way === way && Math.abs(last.at - at) < 6 && now - last.born < 130) return false;
		this.emit(at, way, now, Math.min(1, (depth - gap) / 2.5));
		return true;
	}

	// A strike splits the film in two. The trough follows the point of
	// contact. A glancing blow puts more energy into the leading wave.
	strike(at: number, lean: number, force: number, now: number) {
		this.emit(at, 0, now, force);
		this.emit(at, -1, now, force * (.72 - .28 * lean));
		this.emit(at, 1, now, force * (.72 + .28 * lean));
	}

	private emit(at: number, way: number, now: number, strength: number) {
		const pulse = this.pulses[this.cursor] ??= { at, way, born: now, strength };
		pulse.at = at;
		pulse.way = way;
		pulse.born = now;
		pulse.strength = strength;
		this.cursor = (this.cursor + 1) % count;
		this.last = now;
	}

	// Most of the displacement is in the initial crest. Its faint
	// tail can use the slower cadence of the settling film.
	fresh(now: number) {
		return now - this.last < lifetime * .34;
	}

	apply(levels: Float32Array, now: number) {
		if (now - this.last >= lifetime) return false;
		for (const pulse of this.pulses) {
			const t = (now - pulse.born) / lifetime;
			if (t <= 0 || t >= 1) continue;
			if (!pulse.way) {
				// Squeeze into the lips, never into an empty neighbour or
				// off an edge. Surface tension fills the dent back in.
				if (t < .42) this.dent(levels, pulse.at, pulse.strength * smooth(t * 32) * (1 - smooth(t / .42)));
				continue;
			}
			const energy = pulse.strength * smooth(t * 15) * (1 - t) ** 2;
			const center = pulse.at + pulse.way * (1 + 16 * t * (1 - .45 * t));
			this.shift(levels, center, pulse.way, energy);
			this.shift(levels, center - pulse.way * 4, -pulse.way, energy * .42);
		}
		return true;
	}

	private dent(levels: Float32Array, at: number, force: number) {
		for (let j = -2; j <= 2; j++) {
			const i = at + j;
			if (!(levels[i] > 0)) continue;
			const share = levels[i] * force * (.78 - .15 * j * j);
			for (let side = -1; side <= 1; side += 2) {
				if (j * side < 0) continue;
				const to = at + side * 3;
				if (!(levels[to] > 0 && levels[to - side] > 0 && levels[to - side * 2] > 0)) continue;
				const amount = j ? share : share * .5;
				levels[i] -= amount;
				levels[to] += amount;
			}
		}
	}

	private shift(levels: Float32Array, center: number, way: number, energy: number) {
		// Work back from the crest so the same ink cannot move twice.
		const front = Math.round(center) + 2 * way;
		for (let j = 0; j < 5; j++) {
			const i = front - j * way;
			const to = i + 2 * way;
			if (!(levels[i] > 0 && levels[i + way] > 0 && levels[to] > 0)) continue;
			const d = (i - center) / 2.5;
			const pushed = Math.min(3.6, levels[i] * .64) * energy * (1 - d * d) ** 2;
			levels[i] -= pushed;
			levels[to] += pushed;
		}
	}
}
