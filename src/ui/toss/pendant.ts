import { smooth } from './drying.ts';

// One hanging drop per patch of ceiling. Neighbouring deposits feed
// the same neck, including the very last bit left on the ceiling.
export class Pendant {
	private volume = 0;
	private moment = 0;
	private last: number;
	private until = 0;
	private waiting = 0;
	private readonly capacity: number;
	readonly delay: number;
	at = 0;
	radius = 0;
	length = 0;
	neck = 0;

	constructor(now: number, seed: number) {
		this.last = now;
		// Cohesion keeps a larger patch together. Neighbouring patches
		// yield at different times even after one long, fast stroke.
		this.capacity = 290 + 160 * seed;
		this.delay = 450 + 2400 * seed;
	}

	extend(until: number) {
		this.until = Math.max(this.until, until);
		this.waiting = 0;
	}

	feed(at: number, amount: number) {
		this.volume += amount;
		this.moment += at * amount;
	}

	advance(now: number, levels: Float32Array, nextBead: number, release?: (at: number, length: number, radius: number) => void) {
		const done = now >= this.until;
		if (this.volume > 0) {
			this.at = this.moment / this.volume;
			// Even a partial bead stretches and pinches off when the last
			// supporting film drains. Avoid an extra tiny drop at the end.
			const remaining = this.until - now;
			const loaded = Math.min(1, this.volume / this.capacity, (now - this.last) / 2300);
			const progress = Math.max(1 - remaining / 940, loaded);
			const stretch = smooth((progress - .58) / .42);
			const depth = levels[Math.round(this.at)];
			this.radius = Math.min(7, Math.sqrt(this.volume / (2.4 * Math.PI)));
			this.neck = this.radius * (1.15 - .9 * stretch);
			// Keep the tip moving down as the supporting film gets thinner.
			this.length = Math.max(this.length, depth + this.radius * (.35 + 1.32 * stretch));
			if (done || (now >= nextBead && loaded >= 1 && remaining > 1750)) {
				// A row of beads should not all detach on the same frame.
				// Never replay a backlog when a suspended tab resumes.
				if (now > Math.max(this.until, this.waiting) + 200 || this.radius <= .7) return 'empty';
				if (now < nextBead) {
					this.waiting = nextBead;
					return 'waiting';
				}
				release?.(this.at, this.length, this.radius);
				this.last = now;
				this.volume = this.moment = this.radius = this.length = 0;
				return done ? 'last' : 'released';
			}
		}
		return done ? 'empty' : 'holding';
	}
}
