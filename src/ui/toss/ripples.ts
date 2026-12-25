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
		const strength = Math.min(1, (depth - gap) / 2.5);
		const pulse = this.pulses[this.cursor] ??= { at, way, born: now, strength };
		pulse.at = at;
		pulse.way = way;
		pulse.born = now;
		pulse.strength = strength;
		this.cursor = (this.cursor + 1) % count;
		this.last = now;
		return true;
	}

	apply(levels: Float32Array, now: number) {
		if (now - this.last >= lifetime) return false;
		for (const pulse of this.pulses) {
			const t = (now - pulse.born) / lifetime;
			if (t <= 0 || t >= 1) continue;
			const energy = pulse.strength * smooth(t * 15) * (1 - t) ** 2;
			const center = pulse.at + pulse.way * (1 + 16 * t * (1 - .45 * t));
			this.shift(levels, center, pulse.way, energy);
			this.shift(levels, center - pulse.way * 4, -pulse.way, energy * .42);
		}
		return true;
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
