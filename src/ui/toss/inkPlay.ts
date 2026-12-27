import type { InkSound } from './inkSound.ts';
import { clamp } from './flight.ts';
import { smooth } from './drying.ts';

type Note = Parameters<InkSound>[0][number];
export type Pop = { shape: 'crown' | 'jet' | 'whirl'; force: number; spin: number; duration: number };

// Draw without replacement. Even when the bag refills, the last sound
// cannot play twice in a row. No state is shared between companions.
function choices(size: number, random: () => number) {
	let used = 0, last = -1;
	return (first = Math.floor(random() * size)) => {
		if (used === (1 << size) - 1) used = 0;
		let i = first;
		for (let n = 0; n < size && (i === last || (used & (1 << i))); n++) i = (i + 1) % size;
		used |= 1 << i;
		return last = i;
	};
}

function glide(from: number, to: number, level: number, length: number, at = 0, rounded = false): Note {
	return { at, attack: .008, length, layers: [{ of: rounded ? 'sine' : 'triangle', from, to, level }] };
}

const shapes = ['crown', 'jet', 'whirl'] as const;

// Gestures use the companion's existing voice and cancellation envelope.
// All times below are relative to a single Web Audio scheduling instant.
export class InkPlay {
	private readonly syllable;
	private readonly shape;
	private lastTap = -Infinity;
	private lastShake = -Infinity;
	private turns = 0;
	private pace = .5;
	private taps = 0;
	private quiet = 0;
	private reform = 0;
	pop: Pop = { shape: 'crown', force: .5, spin: 1, duration: 0 };

	constructor(private readonly random = Math.random) {
		this.syllable = choices(6, random);
		this.shape = choices(shapes.length, random);
	}

	// The miniature still uses its own fuse. Quick taps give it a taller
	// impulse, spaced ones a softer swirl. The final clicks stretch it.
	tap(count: number, limit: number, timing: { off: number; scattered: number }, now = performance.now()) {
		const interval = now - this.lastTap;
		this.lastTap = now;
		this.taps = count;
		if (count === 1 || interval > 800) this.pace = .5;
		else this.pace += (smooth((325 - interval) / 240) - this.pace) * .5;
		if (count === limit) {
			const preferred = this.pace > .78 ? 1 : this.pace < .3 ? 2 : 0;
			this.pop = { shape: shapes[this.shape(preferred)], force: .24 + .76 * this.pace,
				spin: this.random() < .5 ? -1 : 1, duration: timing.scattered - timing.off };
			this.reform = now + timing.scattered;
		}
		return .09 + .88 * smooth(count / limit) + .03 * this.random();
	}

	// Only the charge and dispersal are out of reach. Catching the
	// returning body works even while the last bit of wobble is visible.
	popping(now = performance.now()) {
		return now < this.reform;
	}

	cancel() {
		this.reform = 0;
	}

	scatter(now = performance.now()) {
		this.reform = now + this.pop.duration;
	}

	shake(force: number, now = performance.now()): Note[] {
		const gap = now - this.lastShake;
		this.lastShake = now;
		this.turns = gap < 820 ? Math.min(5, this.turns + 1) : 0;
		const speed = clamp(force, 0, 1);
		const pitch = (382 + 136 * speed) * (.92 + .16 * this.random());
		const level = (.012 + .012 * speed) * (1 - .074 * this.turns);
		const t = .127 - .047 * speed + .02 * this.random();
		switch (this.syllable()) {
			case 0: // A round gulp and a tiny hiccup.
				return [glide(pitch, pitch * .49, level, t, 0, true),
					glide(pitch * .86, pitch * 1.61, level * .83, t * .83, t * .76)];
			case 1: // A single, breathy squeak.
				return [{ ...glide(pitch * .77, pitch * 1.82, level, t * 1.64),
					waver: { rate: 24 + 12 * speed, depth: 117 } }];
			case 2:
				return [glide(pitch * 1.42, pitch * 1.11, level * .88, t * .8),
					glide(pitch * 1.25, pitch * .81, level, t, t * .84),
					glide(pitch, pitch * .68, level * .58, .061, t * 1.68, true)];
			case 3: {
				const trill = glide(pitch * 1.17, pitch * .54, level, t * 1.88);
				trill.waver = { rate: 17 + 8 * speed, depth: 185 };
				return [trill];
			}
			case 4:
				return [glide(pitch * .63, pitch * 1.27, level * .9, t, 0, true),
					glide(pitch * 1.29, pitch * 1.05, level * .82, t * 1.2, t * .59)];
			default:
				return [glide(pitch * 1.52, pitch * .76, level * .84, t),
					glide(pitch * .67, pitch * 1.12, level * .78, t * .66, t * 1.36, true)];
		}
	}

	laugh(wound: number, now = performance.now()): Note[] {
		// Dense taps can still change the expression without continually
		// cutting the last syllable short.
		if (now < this.quiet) return [];
		this.quiet = now + 80;
		const pitch = (627 + 364 * wound) * (.91 + .16 * this.random());
		const t = .105 - .038 * this.pace;
		const up = this.taps % 3 === 0;
		const notes = [glide(pitch, pitch * (up ? 1.22 : .78), .024, t)];
		if (this.taps === 1 || this.pace < .64)
			notes.push(glide(pitch * .91, pitch * .72, .017, t, t * .93));
		if (wound > .6) notes.push(glide(pitch * .23, pitch * .5, .015, .105, .014, true));
		return notes;
	}

	explode(off: number, back: number): Note[] {
		const { shape, force } = this.pop;
		const jet = shape === 'jet', whirl = shape === 'whirl';
		const base = (jet ? 333 : whirl ? 273 : 218) * (.95 + .1 * this.random());
		const charge = glide(base, base * (jet ? 3.35 : whirl ? 2.04 : 2.76), .019, off + .01);
		charge.attack = off * .76;
		charge.waver = { rate: whirl ? 16 : 24, depth: whirl ? 145 : 52 };
		// Let the body supply the low pop. Give the jet more air and the
		// whirl a second, smaller pulse as it starts to turn.
		const wet = .044 + force * .009;
		const notes: Note[] = [charge, { at: off, attack: .005, length: jet ? .215 : whirl ? .26 : .32, layers: [
			{ from: base * (whirl ? .57 : .78), to: jet ? 88 : whirl ? 63 : 48, level: wet },
			{ from: base * 1.65, to: base * .51, level: wet * .4 },
			{ of: 'hiss', from: jet ? 2430 : 1420, to: jet ? 410 : 260, level: wet * (whirl ? .59 : .98) }
		] }];
		if (whirl) notes.push(glide(base * .94, 76, wet * .54, .18, off + .105, true));

		// The spray, a brief pocket of quiet, then the pieces inhaling
		// just before the body springs back to its seat.
		const count = jet ? 4 : whirl ? 2 : 3;
		for (let i = 0; i < count; i++) {
			const p = base * (1.37 + .34 * this.random()) * (jet ? 1 + .27 * i : 1.65 - .24 * i);
			notes.push(glide(p * (whirl ? 1.44 : .53), p * (whirl ? .47 : 1.23),
				.017 - .0025 * i, whirl ? .18 : .1, off + .065 + i * (whirl ? .166 : .089), true));
		}
		const inhale = jet ? .164 : whirl ? .265 : .215;
		const tuck = glide(base * .61, base * 1.6, .013, inhale, back - inhale, true);
		tuck.attack = inhale * .7;
		const spring = glide(base * 1.27, base * (jet ? 3.1 : 2.84), .027, whirl ? .21 : .138, back, true);
		if (whirl) spring.waver = { rate: 21, depth: 180 };
		notes.push(tuck, spring, jet
			? glide(base * 2.91, base * 1.6, .014, .14, back + .074, true)
			: glide(base * 2.67, base * (whirl ? 1.85 : 2.22), .015, .185, back + (whirl ? .145 : .113)));
		return notes;
	}
}
