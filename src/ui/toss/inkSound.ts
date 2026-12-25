import type { companionSound } from '@botzcore/ui';
import { clamp, type Surface } from './flight.ts';

type Notes = Parameters<typeof companionSound>[0];
export type InkSound = (notes: Notes, loud: boolean) => void;

// Use the companion's synth, including the shared audio context and mute.
// Pitch depends on the surface, speed, direction and a small variation per stroke.
export class InkSounds {
	private next = 0;
	private distance = 0;
	private direction = 0;
	private last = -Infinity;
	private variant = 0;

	constructor(private readonly play: InkSound, private readonly random = Math.random) {}

	rub(now: number, surface: Surface, travel: number, speed: number, load: number) {
		if (now - this.last > 140) this.distance = this.direction = 0;
		this.last = now;
		const direction = Math.sign(travel);
		const turn = this.direction !== 0 && direction !== this.direction;
		this.direction = direction;
		this.distance += Math.abs(travel);
		if (now < this.next || speed < 60 || this.distance < (turn ? 10 : 25)) return;
		this.distance = 0;
		const fast = clamp(speed / 1200, 0, 1);
		this.next = now + 165 - 64 * fast + 35 * this.random();
		this.variant = (this.variant + 1 + Math.floor(2 * this.random())) % 3;
		const root = surface === 'perch' ? 340 : surface === 'floor' ? 215 : surface === 'ceiling' ? 365 : 280;
		const pitch = root * (1 + .32 * fast - .18 * load) * [.91, 1, 1.13][this.variant];
		const level = .006 + .009 * fast + .006 * load;
		const end = pitch * (direction > 0 ? 1.35 : .72);
		const length = .155 - .055 * fast;
		const sweep: Notes[number] = {
			attack: .018, length, hold: .012,
			waver: { rate: 16 + 14 * fast, depth: 28 + load * 42 },
			layers: [
				{ from: pitch, to: end, level },
				{ of: 'hiss', from: pitch * 4, to: end * 2.6, level: level * .43 }
			]
		};
		const squeak: Notes[number] = { at: length * .5, attack: .008, length: .081,
			layers: [{ of: 'triangle', from: end * 1.28, to: pitch * 1.51, level: level * .55 }] };
		this.play(turn || this.variant === 2 ? [sweep, squeak] : [sweep], false);
	}

	// A few light secondary drops after a hard impact, beneath the main voice.
	splash(now: number, force: number) {
		if (now < this.next || force < .35) return;
		this.next = now + 170;
		const pitch = 440 + 280 * this.random();
		const drops: Notes[number][] = [];
		for (let i = 0; i < (force > .72 ? 2 : 1); i++) {
			const from = pitch * (1 + i * .43);
			drops.push({ at: .06 + i * .052 + this.random() * .025, attack: .004, length: .084,
				layers: [{ from, to: from * (1.24 + .44 * this.random()), level: .012 * force / (1 + i) }] });
		}
		this.play(drops, force >= .48);
	}
}
