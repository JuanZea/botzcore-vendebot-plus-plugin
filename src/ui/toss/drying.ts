import { clamp } from './flight.ts';

export const smooth = (value: number) => {
	const t = clamp(value, 0, 1);
	return t * t * (3 - 2 * t);
};

/** What is left where it slides takes so long to dry. */
export const dries = 4600;

/** How much of its height is left of what was left so long ago: it spreads at once, lies a while, and draws back. */
export const lying = (age: number) => (1 - (1 - clamp(age / 120, 0, 1)) ** 3) * (1 - smooth((age / dries - 0.5) / 0.5) ** 1.5);

/**
 * Whether a pool lies just as it did a moment ago: all of it has spread, and none of it draws back yet. Its points
 * are in the order they were left, so the newest and the oldest say it for all of them.
 */
export const lies = (points: { born: number }[], now: number) =>
	points.length < 2 || (now - points[points.length - 1].born >= 120 && now - points[0].born <= dries / 2);

/**
 * When a pool that lies as it did stops doing so: its oldest starts to draw back; or, with too little of it to
 * draw, it is given up a moment after it was last added to (`last`).
 */
export const stirs = (points: { born: number }[], last: number) => (points.length < 2 ? last + 200 : points[0].born + dries / 2);

/** Back off new particles under sustained frame pressure. Count a timestamp
 * just once even when several effects share it, and ignore idle gaps. */
export class ParticleBudget {
	private last = -Infinity;
	private pressure = 0;

	sample(now: number) {
		const ms = now - this.last;
		if (ms <= 0) return;
		this.last = now;
		if (ms > 150) this.pressure = 0;
		else this.pressure = clamp(this.pressure + (ms > 22 ? 1 : -.25), 0, 6);
	}

	get limited() {
		return this.pressure >= 3;
	}

	count(n: number) {
		return this.limited ? Math.ceil(n / 2) : n;
	}
}

export type Clock = {
	frame(run: (now: number) => void): number;
	unframe(id: number): void;
	after(run: () => void, ms: number): unknown;
	unafter(id: unknown): void;
};
const page: Clock = {
	frame: (run) => requestAnimationFrame(run),
	unframe: (id) => cancelAnimationFrame(id),
	after: (run, ms) => setTimeout(run, ms),
	unafter: (id) => clearTimeout(id as ReturnType<typeof setTimeout>)
};

/**
 * A frame loop that sleeps while what it draws stays as it is. `run` draws a frame and says when what it drew next
 * changes, on the clock frames are told the time by: now or before, and it runs again with the next frame; later,
 * and it waits until then without a frame in between; Infinity, and it does not run again. `wake` has it run with
 * the next frame whatever it was waiting for, as when something it draws has changed; `stop` leaves nothing waiting.
 */
export function pacer(run: (now: number) => number, clock: Clock = page) {
	let frame = 0;
	let timer: unknown;
	function wake() {
		if (timer !== undefined) clock.unafter(timer);
		timer = undefined;
		if (!frame) frame = clock.frame(step);
	}
	function step(now: number) {
		frame = 0;
		const next = run(now);
		// Woken while it ran, it has its frame already.
		if (frame || next === Infinity) return;
		if (next > now) timer = clock.after(wake, next - now);
		else frame = clock.frame(step);
	}
	return {
		wake,
		stop() {
			if (frame) clock.unframe(frame);
			if (timer !== undefined) clock.unafter(timer);
			frame = 0;
			timer = undefined;
		}
	};
}
