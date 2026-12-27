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

	// Shared gate for surface sounds. Keep the companion's own voice
	// audible, including when several surfaces meet in the same frame.
	private nextStroke = 0;
	private lastAction = -Infinity;

	rub(now: number, surface: Surface, travel: number, speed: number, load: number, wet = 0) {
		if (now - this.last > 140) this.distance = this.direction = 0;
		this.last = this.lastAction = now;
		const direction = Math.sign(travel);
		const turn = this.direction !== 0 && direction !== this.direction;
		this.direction = direction;
		this.distance += Math.abs(travel);
		if (now < this.next || now < this.nextStroke || speed < 60 || this.distance < (turn ? 10 : 25)) return;
		this.distance = 0;
		const fast = clamp(speed / 1200, 0, 1);
		this.next = now + 65;
		this.nextStroke = now + 191 - 55 * fast + 36 * this.random();
		this.variant = (this.variant + 1 + Math.floor(2 * this.random())) % 3;
		const root = surface === 'perch' ? 310 : surface === 'floor' ? 214 : surface === 'ceiling' ? 325 : 265;
		const pitch = root * (1 + .25 * fast - .13 * load - .22 * wet) * (.92 + .08 * this.variant);
		const end = pitch * (direction > 0 ? 1.29 + .13 * wet : .75 - .10 * wet);
		const level = .005 + .007 * fast + .005 * load;
		const length = .18 - .056 * fast + .041 * wet;
		// A rounded elastic glide under a very soft, filtered friction
		// layer. On a wet reversal the contracting lip burbles once.
		const sweep: Notes[number] = {
			attack: .024, length, hold: .018,
			layers: [
				{ from: pitch, to: end, level },
				{ of: 'hiss', from: pitch * 4.3, to: end * 2.4, level: level * (.37 - .2 * wet) }
			]
		};
		if ((turn || this.variant === 2) && wet > .16) {
			this.play([sweep, { at: .56 * length, attack: .009, length: .084,
				layers: [{ from: end * .78, to: pitch * 1.62, level: level * .58 }] }], false);
		} else this.play([sweep], false);
	}

	// A short suction sound on the visible break of a stretched thread.
	peel(now: number, wet: number) {
		if (now < this.next || wet < .12) return;
		this.lastAction = now;
		this.next = now + 145;
		const pitch = 280 - 110 * wet + 26 * this.random();
		const level = .012 + .014 * wet;
		this.play([
			{ attack: .005, length: .074, layers: [{ from: pitch * 1.46, to: pitch * .66, level }] },
			{ at: .026, attack: .008, length: .093 + wet * .032,
				layers: [{ from: pitch, to: pitch * 2.46, level: level * .8 }] }
		], false);
	}

	// Never let a drying wall keep making noise while the user works.
	bead(now: number, radius: number, speed: number) {
		if (now < this.next || now - this.lastAction > 1050 || radius < 2.7 || speed < 370) return;
		this.next = now + 310;
		const pitch = 1280 / Math.sqrt(radius) * (.88 + .16 * this.random());
		this.play([{ attack: .004, length: .085 + radius * .007,
			layers: [{ from: pitch * .65, to: pitch, level: .003 + .005 * Math.min(1, speed / 1200) }] }], false);
	}

	// Leave dry hits to the existing elastic voice unless they are hard.
	// The deeper the film, the lower and longer the returning bubble.
	splash(now: number, force: number, wet = 0, rally = false) {
		if (!rally && (now < this.next || force < .35 - .18 * wet)) return;
		this.lastAction = now;
		this.next = now + (rally ? 245 : 155);
		const pitch = (425 + 140 * this.random()) * (1 - .47 * wet);
		const level = .006 + .007 * force + .014 * wet;
		const notes: Notes[number][] = [];
		if (wet > .16) notes.push({ attack: .007, length: .09 + .07 * wet, layers: [
			{ from: pitch * .86, to: pitch * .38, level: level * .72 },
			{ of: 'hiss', from: 1350 - 560 * wet, to: 340, level: level * .31 }
		] });
		notes.push({ at: .046 + wet * .025, attack: .005, length: .087 + wet * .04,
			layers: [{ from: pitch * .68, to: pitch * (1.19 + .44 * wet), level }] });
		if (rally) notes.push({ at: .126, attack: .006, length: .12,
			layers: [{ from: 440 + 120 * this.random(), to: 975, level: .009 }] });
		this.play(notes, force >= .48);
	}
}
