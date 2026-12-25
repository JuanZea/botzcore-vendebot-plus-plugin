// Coordinates are the centre of the miniature, in CSS pixels. The input is
// a one-way platform: it catches a fall but lets a jump through from below.
export type Point = { x: number; y: number };
export type Ledge = { left: number; right: number; height: number; round?: number };
export type Stage = {
	left: number; right: number; top: number; bottom: number;
	boxLeft: number; boxRight: number; perch: number;
	start: number; end: number;
	tab?: Ledge;
};

export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

// The tab occupies the right end of the rail. A flight can cross its top
// from below, just like the ordinary composer.
export function perchAt(x: number, { tab, perch, top }: Stage) {
	return tab && x >= tab.left ? Math.max(top, perch - tab.height) : perch;
}

// A hand sliding along the rail rolls the body over the shoulder. A throw,
// in contrast, still collides with the solid step.
function glide(value: number, low: number, high: number) {
	const distance = Math.min(value - low, high - value);
	if (distance >= 14) return value;
	const t = clamp((distance - 6) / 8, 0, 1);
	const edge = value - low <= high - value ? low : high;
	return edge + (value - edge) * t * t * (3 - 2 * t);
}

export function heldAt(sample: Point, stage: Stage & { radius: number }) {
	const x = glide(sample.x, stage.left, stage.right);
	const y = glide(sample.y, stage.top, stage.bottom);
	if (x < stage.boxLeft || x > stage.boxRight) return { x, y };
	let ledge = stage.perch;
	if (stage.tab) {
		const t = clamp((x - stage.tab.left + stage.radius) / stage.radius, 0, 1);
		ledge -= stage.tab.height * t * t * (3 - 2 * t);
	}
	const distance = Math.min(Math.abs(y - ledge), Math.abs(y - stage.perch));
	const t = clamp((distance - 5) / 15, 0, 1);
	return { x, y: ledge + (y - ledge) * t * t * (3 - 2 * t) };
}

// A resting avatar needs support under both sides of its base. Ease it
// away from the step without changing the centre used to detect a hit.
export function restingX(x: number, { start, end, tab }: Stage) {
	if (tab) {
		const foot = Math.min(14, (tab.right - tab.left) / 2);
		x = x < tab.left ? Math.min(x, tab.left - foot) : clamp(x, tab.left + foot, tab.right - foot);
	}
	return clamp(x, start, end);
}

export type Contact = { surface: Surface; along: number; at: number };

/** The physical edge under the centre of a held or sliding avatar. */
export function contact({ x, y }: Point, stage: Stage & { radius: number }): Contact | undefined {
	const { left, right, top, bottom, radius } = stage;
	if (y <= top + 1) return { surface: 'ceiling', along: x, at: top - radius };
	if (y >= bottom - 1) return { surface: 'floor', along: x, at: bottom + radius };
	if (x <= left + 1) return { surface: 'left', along: y, at: left - radius };
	if (x >= right - 1) return { surface: 'right', along: y, at: right + radius };
	const perch = perchAt(x, stage);
	if (x >= stage.boxLeft && x <= stage.boxRight && Math.abs(y - perch) < 1.5) {
		return { surface: 'perch', along: x, at: perch + radius - 1 };
	}
}

export function position(x: number, stage: Stage) {
	const { start, end } = stage;
	return end > start ? (restingX(x, stage) - start) / (end - start) : 0;
}

// Estimate release velocity over a short trailing window, including time
// spent holding still. The last pointer event alone is often a duplicate.
export type Sample = Point & { time: number };
export function velocity(samples: Sample[]): Point {
	const last = samples[samples.length - 1];
	// Keep ordinary throws controlled, even when the last event is a spike.
	const first = samples.find(p => last.time - p.time <= 95)!;
	const elapsed = Math.max(16, last.time - first.time);
	const x = (last.x - first.x) * 1000 / elapsed;
	const y = (last.y - first.y) * 1000 / elapsed;
	const speed = Math.hypot(x, y);
	const normal = speed <= 2000 ? speed : 2000 + 500 * Math.tanh((speed - 2000) / 500);
	const scale = speed < 90 ? 0 : normal / speed;

	// A deliberate snap needs both speed and distance. Blend toward the
	// final direction so a slow wind-up never triggers a sudden jump in power.
	const recent = samples.find(p => last.time - p.time <= 48)!;
	const dx = last.x - recent.x, dy = last.y - recent.y;
	const distance = Math.hypot(dx, dy);
	const flick = distance * 1000 / Math.max(28, last.time - recent.time);
	if (flick <= 4200) return { x: x * scale, y: y * scale };
	const t = clamp((flick - 4200) / 2400, 0, 1);
	const burst = t * t * (3 - 2 * t);
	const base = scale * (1 - burst);
	const boost = 12800 * burst / distance;
	return { x: x * base + dx * boost, y: y * base + dy * boost };
}

/**
 * Puts off to the next frame what need be done no more than once in one: asked for again before then, it is still
 * done the once. `drop` forgets it was asked for.
 */
export function eachFrame(
	run: () => void,
	request: (run: () => void) => number = (run) => requestAnimationFrame(run),
	cancel: (id: number) => void = (id) => cancelAnimationFrame(id)
) {
	let id = 0;
	return {
		ask() {
			if (!id) id = request(() => {
				id = 0;
				run();
			});
		},
		drop() {
			if (id) cancel(id);
			id = 0;
		}
	};
}

/**
 * Tells a hand that shakes what it holds from one that carries it: so many turns back on itself in a short while,
 * each after a real swing, on either axis. A tremble is no turn, and neither is going round a corner once.
 */
export class Shake {
	#last?: Point;
	#way = { x: 0, y: 0 };
	#far = { x: 0, y: 0 };
	#turns: { time: number; far: number }[] = [];
	#quiet = 0;

	/** Takes where the hand is now, and says how hard it is being shaken, from 0 to 1, each time it is: not more often than it can be answered. */
	feel(point: Point, time: number): number | undefined {
		const last = this.#last;
		this.#last = { x: point.x, y: point.y };
		if (!last) return;
		for (const axis of ['x', 'y'] as const) {
			const moved = point[axis] - last[axis];
			if (!moved) continue;
			if (Math.sign(moved) === this.#way[axis]) {
				this.#far[axis] += Math.abs(moved);
				continue;
			}
			if (this.#far[axis] >= Shake.swing) this.#turns.push({ time, far: this.#far[axis] });
			this.#way[axis] = Math.sign(moved);
			this.#far[axis] = Math.abs(moved);
		}
		while (this.#turns.length && time - this.#turns[0].time > Shake.within) this.#turns.shift();
		if (this.#turns.length < Shake.turns || time < this.#quiet) return;
		const travel = this.#turns.reduce((sum, turn) => sum + turn.far, 0);
		const force = clamp(travel / Math.max(120, time - this.#turns[0].time) / 1.5, 0.15, 1);
		this.#turns.length = 0;
		this.#quiet = time + Shake.rest;
		return force;
	}

	/** How far a swing goes before turning back counts, in pixels; how many turns make a shake, within how long; and how long before another is said, in milliseconds. */
	static readonly swing = 18;
	static readonly turns = 3;
	static readonly within = 650;
	static readonly rest = 380;
}

/**
 * Tells when a hand jerks what it holds, and which way what is on it then goes: on as the hand was going at its
 * fastest, when within a moment of that the hand is hardly going that way any more, or is going back. A hand that
 * only slows down throws nothing off, and neither does one that never went fast.
 */
export class Jerk {
	/** The same filtered velocity drives the body and the beads. */
	get speed(): Readonly<Point> { return this.#going; }

	#last?: Sample;
	#going = { x: 0, y: 0 };
	#peak?: Point & { speed: number; time: number };
	#quiet = 0;

	/** Takes where the hand is now, and says how what is thrown off goes, in pixels a second, each time something is. */
	feel(point: Point, time: number): Point | undefined {
		const last = this.#last;
		this.#last = { x: point.x, y: point.y, time };
		if (!last) return;
		const dt = time - last.time;
		if (dt <= 0) return;
		// Held still a while, it starts from nothing.
		if (dt > 120) {
			this.#going = { x: 0, y: 0 };
			this.#peak = undefined;
			return;
		}
		const share = 1 - Math.exp(-dt / Jerk.eased);
		const going = this.#going;
		going.x += (((point.x - last.x) / dt) * 1000 - going.x) * share;
		going.y += (((point.y - last.y) / dt) * 1000 - going.y) * share;
		const speed = Math.hypot(going.x, going.y);
		const peak = this.#peak;
		const now = { x: going.x, y: going.y, speed, time };
		if (!peak || speed >= peak.speed) return void (this.#peak = now);
		// How much of the way it went at its fastest it still goes.
		const along = (going.x * peak.x + going.y * peak.y) / (peak.speed || 1);
		if (along > peak.speed * Jerk.kept) {
			// Slowing little by little: what it goes at now is what there is to lose.
			if (time - peak.time > Jerk.within) this.#peak = now;
			return;
		}
		this.#peak = now;
		if (peak.speed < Jerk.least || time - peak.time > Jerk.within || time < this.#quiet) return;
		this.#quiet = time + Jerk.rest;
		return { x: peak.x, y: peak.y };
	}

	/** How fast it has to have gone, in pixels a second; how soon after that it has to have all but stopped, how little of its way it may keep, how long the hand's way is eased over, and how long before another is said, in milliseconds. */
	// No longer a rest than half a swing of the fastest shake a hand makes, or every other turn of it would be
	// passed over, and all of it thrown the one way.
	// Only a real tug: carried about briskly, or shaken without much force, it holds on to what it has.
	static readonly least = 2100;
	static readonly within = 160;
	static readonly kept = 0.3;
	static readonly eased = 16;
	static readonly rest = 28;
}

/** A fast reversal ejects droplets immediately. Repeated, smaller swings
 * also shed ink even when none of them is by itself a hard tug. */
export class Shaking {
	private readonly jerk = new Jerk();
	private readonly shake = new Shake();
	private emitted = -Infinity;

	get speed() { return this.jerk.speed; }

	move(sample: Sample, fling: (count: number, direction: Point) => void) {
		const { x, y } = this.speed;
		const thrown = this.jerk.feel(sample, sample.time);
		const force = this.shake.feel(sample, sample.time);
		if (thrown) {
			this.emitted = sample.time;
			const speed = Math.hypot(thrown.x, thrown.y);
			fling(clamp(Math.round((speed - 1700) / 330), 2, 11), thrown);
		} else if (force !== undefined && sample.time - this.emitted > 120) {
			this.emitted = sample.time;
			// Use the incoming momentum, even if the hand stopped at the turn.
			const direction = Math.hypot(x, y) > 80 ? { x, y } : { x: -this.speed.x, y: -this.speed.y };
			const speed = Math.hypot(direction.x, direction.y);
			if (speed > 0) {
				const scale = Math.max(1, (420 + 360 * force) / speed);
				fling(2 + Math.round(4 * force), { x: direction.x * scale, y: direction.y * scale });
			}
		}
		return force;
	}
}

export type Surface = 'left' | 'right' | 'ceiling' | 'floor' | 'perch';
export type Impact = Point & { surface: Surface; force: number; slide: number; shoulder?: boolean };

// Common multiple of 30, 60, 90 and 120 Hz. The display only decides when
// to show a pose, not how much momentum a collision takes away.
const tick = 1 / 360;
const gravity = 2650;
const drag = .24;

/** Scale only the fast part of a throw by the room along its direction.
 * Keep the direction and small placement gestures unchanged, even in portrait. */
export function launch(speed: Point, stage: Stage): Point {
	const v = Math.hypot(speed.x, speed.y);
	if (v <= 1250) return speed;
	const across = Math.max(1, stage.right - stage.left);
	const down = Math.max(1, stage.bottom - stage.top);
	const room = v / Math.hypot(speed.x * 1360 / across, speed.y * 800 / down);
	const scale = (1250 + (v - 1250) * Math.min(1, Math.sqrt(room))) / v;
	return { x: speed.x * scale, y: speed.y * scale };
}

export type Aim = Point & { brace: boolean };

export class Flight {
	x: number;
	y: number;
	vx: number;
	vy: number;
	tilt = 0;
	squash = 0;
	private recoil = 0;
	private lean = 0;
	private spin = 0;
	phase: 'fall' | 'crouch' | 'jump' | 'land' | 'rest' = 'fall';
	private elapsed = 0;
	private fromPerch = false;
	private launch = { x: 0, y: 0, duration: 0 };
	private gripping?: 'left' | 'right' | 'ceiling';

	private readonly onImpact?: (hit: Impact) => void;

	constructor(point: Point, speed: Point, onImpact?: (hit: Impact) => void) {
		this.onImpact = onImpact;
		this.x = point.x;
		this.y = point.y;
		this.vx = speed.x;
		this.vy = speed.y;
	}

	// Only a gentle release from the hand sticks. A deliberate pull away
	// or a hard throw still goes through the ordinary collision solver.
	grip(surface?: Surface) {
		if (surface !== 'left' && surface !== 'right' && surface !== 'ceiling') return;
		const into = surface === 'ceiling' ? -this.vy : surface === 'left' ? -this.vx : this.vx;
		if (into < -55 || into > 640 || Math.hypot(this.vx, this.vy) > 950) return;
		this.gripping = surface;
		if (surface === 'ceiling') this.vy = 0;
		else this.vx = 0;
	}

	/** CRM: le da otro (crowd.ts), y sale a esa velocidad desde donde esté, dejando lo que hiciera. */
	strike(speed: Point, apart: Point = { x: 0, y: 0 }) {
		this.gripping = undefined;
		this.phase = 'fall';
		this.elapsed = 0;
		this.x += apart.x;
		this.y += apart.y;
		this.vx = speed.x;
		this.vy = speed.y;
		this.spin += clamp(speed.x / 9, -150, 150);
		this.squash = .05 + .2 * clamp(Math.hypot(speed.x, speed.y) / 2200, 0, 1);
	}

	// Predict only the next contact. A wall may come before the apex, and
	// the composer catches only the downward half of the parabola.
	aim(stage: Stage): Aim | undefined {
		const { left, right, top, bottom, boxLeft, boxRight, perch, start, end } = stage;
		if (this.gripping || this.phase === 'land' || this.phase === 'rest') return;
		let x: number, y: number, brace = false;
		if (this.phase === 'jump' || this.phase === 'crouch') {
			x = clamp(this.phase === 'jump' ? this.launch.x : this.x, start, end);
			y = perchAt(x, stage);
			brace = this.phase === 'jump' && this.launch.duration - this.elapsed < .075;
		} else {
			const { vx, vy } = this;
			const across = (t: number) => this.x - vx * Math.expm1(-drag * t) / drag;
			const ceiling = vy * vy - 2 * gravity * (this.y - top);
			const rising = vy < 0 && ceiling > 0;
			const fall = (to: number) => {
				const speed2 = vy * vy + 2 * gravity * (to - this.y);
				return speed2 < 0 || (vy >= 0 && to < this.y) ? Infinity : (Math.sqrt(speed2) - vy) / gravity;
			};
			let time = rising ? (-vy - Math.sqrt(ceiling)) / gravity : fall(perch);
			y = rising ? top : perch;
			x = across(time);
			if (!rising && stage.tab) {
				const raised = perchAt(stage.tab.left, stage);
				const earlier = fall(raised);
				const at = across(earlier);
				if (Number.isFinite(earlier) && at >= stage.tab.left && at <= boxRight) {
					time = earlier;
					x = at;
					y = raised;
				}
			}
			if (!rising && (!Number.isFinite(time) || x < boxLeft || x > boxRight)) {
				time = fall(bottom);
				x = across(time);
				y = bottom;
			}
			if (x < left || x > right) {
				x = vx > 0 ? right : left;
				time = -Math.log1p(-drag * (x - this.x) / vx) / drag;
				y = this.y + (vy + gravity * time / 2) * time;
				brace = time < .075 && Math.abs(vx) > 750;
			} else brace = time < .075 && Math.abs(vy + gravity * time) > 750;
		}
		const distance = Math.hypot(x - this.x, y - this.y);
		if (distance > 0) return { x: (x - this.x) / distance, y: (y - this.y) / distance, brace };
	}

	private pending = 0;
	advance(seconds: number, stage: Stage) {
		this.pending += seconds;
		const ticks = Math.floor(this.pending / tick + 1e-9);
		this.pending -= ticks * tick;
		for (let i = 0; i < ticks; i++) {
			// Subdivide a burst enough to cross at most 12 px per step.
			const parts = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy) * tick / 12));
			for (let n = 0; n < parts; n++) this.step(tick / parts, stage);
		}
	}

	// Hard throws keep most of their momentum for the first few contacts.
	// Fade back to ordinary damping as the burst slows or runs its course.
	private retention(normal: number) {
		const speed = clamp((Math.hypot(this.vx, this.vy) - 3600) / 3000, 0, 1);
		const time = clamp((1 - this.elapsed) / .42, 0, 1);
		return normal + (.96 - normal) * speed * time;
	}

	// Only the speed into a surface compresses the body. A grazing hit
	// keeps its sideways momentum, a direct one gives a stronger rebound.
	private impact(speed: number, softness: number, surface: Surface) {
		const side = surface === 'left' || surface === 'right';
		const force = clamp(speed / 2200, 0, 1);
		// Its top keeps turning briefly into a wall even as the centre rebounds.
		if (side) this.spin += Math.sign(this.vx) * 145 * force;
		this.squash = (side ? -1 : 1) * (.035 + .23 * force);
		this.recoil = 0;
		if (speed >= 200) this.onImpact?.({
			surface, force, x: this.x, y: this.y, slide: side ? this.vy : this.vx
		});
		return speed * this.retention(softness + .33 * force);
	}

	private settle(onBox: boolean, stage: Stage) {
		this.lean = this.tilt;
		const away = stage.start === stage.end && Math.abs(this.x - stage.start) > 16;
		this.fromPerch = onBox;
		this.phase = onBox && !away ? 'land' : 'crouch';
		this.elapsed = 0;
		this.vx = this.vy = 0;
		this.y = onBox ? perchAt(this.x, stage) : stage.bottom;
		this.squash = onBox ? clamp(this.squash, .035, .14) : .1;
	}

	private step(dt: number, stage: Stage) {
		const { left, right, top, bottom, tab } = stage;
		this.elapsed += dt;
		// The body trails a change of course and springs back after impact.
		this.spin += (960 * (clamp(this.vx / 90, -19, 19) - this.tilt) - 46 * this.spin) * dt;
		this.tilt += this.spin * dt;
		let pressure = 0;
		if (this.gripping) {
			const above = this.gripping === 'ceiling';
			const t = this.elapsed / (above ? .42 : .62);
			if (t >= 1) this.gripping = undefined;
			else {
				pressure = (above ? .14 : -.12) * (1 - t * t);
				if (above) {
					this.y = top;
					this.vx *= Math.exp(-18 * dt);
				} else {
					this.x = this.gripping === 'left' ? left : right;
					this.vy += (12 + 105 * t * t - this.vy) * (1 - Math.exp(-18 * dt));
				}
			}
		}
		this.recoil -= (1050 * (this.squash - pressure) + 28 * this.recoil) * dt;
		this.squash += this.recoil * dt;
		this.x = clamp(this.x, left, right);
		this.y = clamp(this.y, top, bottom);

		if (this.phase === 'land' || this.phase === 'rest') {
			this.x += (restingX(this.x, stage) - this.x) * (1 - Math.exp(-dt * 30));
			this.y = perchAt(this.x, stage);
			// A little counter-lean as it finds its balance again.
			const t = Math.min(1, this.elapsed / (stage.start === stage.end ? .16 : .28));
			this.tilt = this.lean * Math.cos(2 * Math.PI * t) * (1 - t) ** 2;
			if (t === 1) {
				this.x = restingX(this.x, stage);
				this.tilt = this.squash = this.spin = this.recoil = 0;
				this.phase = 'rest';
			}
			return;
		}
		if (this.phase === 'crouch') {
			this.y = this.fromPerch ? perchAt(this.x, stage) : bottom;
			this.squash = .1 + .16 * Math.sin(Math.PI * this.elapsed / .16);
			if (this.elapsed < .16) return;
			this.phase = 'jump';
			this.elapsed = 0;
			const destination = restingX(this.x, stage);
			const distance = Math.hypot(destination - this.x, this.y - perchAt(destination, stage));
			this.launch = { x: this.x, y: this.y, duration: clamp(.29 + distance / 1250, .36, .68) };
			this.squash = -.13;
			return;
		}
		if (this.phase === 'jump') {
			const { x, y, duration } = this.launch;
			const t = Math.min(1, this.elapsed / duration);
			// Aim at the live input even if the draft grows during the jump.
			const target = restingX(x, stage);
			const perch = perchAt(target, stage);
			const rise = Math.abs(target - x) * .28;
			const arc = Math.min(perch - top, this.fromPerch ? clamp(rise, 18, 128) : Math.max(70, (y - perch) * .45 + 34, rise));
			this.x = clamp(x + (target - x) * t, left, right);
			this.y = clamp(y + (perch - y) * t - 4 * arc * t * (1 - t), top, bottom);
			this.vx = (target - x) / duration;
			this.vy = (perch - y + 4 * arc * (2 * t - 1)) / duration;
			if (t === 1) {
				this.impact(this.vy, 0, 'perch');
				this.settle(true, stage);
			}
			return;
		}

		const before = this.y, from = this.x;
		if (!this.gripping) this.vy += gravity * dt;
		this.vx *= Math.exp(-drag * dt);
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		if (this.x < left || this.x > right) {
			this.x = clamp(this.x, left, right);
			this.vx = -Math.sign(this.vx) * this.impact(Math.abs(this.vx), .52, this.vx < 0 ? 'left' : 'right');
		}
		if (this.y < top) {
			this.y = top;
			this.vy = this.impact(-this.vy, .43, 'ceiling');
		}
		// A low skid meets the tab's shoulder instead of passing under it.
		if (tab && this.vx > 0 && from < tab.left && this.x >= tab.left - 12 &&
			before <= stage.perch && before > perchAt(tab.left, stage)) {
			const force = clamp(this.vx / 2200, 0, 1);
			this.x = Math.max(left, Math.min(from, tab.left - 12));
			if (this.vx >= 120) this.onImpact?.({ surface: 'perch', x: tab.left, y: before, force, slide: this.vy, shoulder: true });
			this.vx *= -.52;
			this.squash = -.05 - .15 * force;
		}
		const perch = perchAt(this.x, stage);
		const onBox = before <= perch && this.y >= perch && this.x >= stage.boxLeft && this.x <= stage.boxRight;
		if (this.vy < 0 || (!onBox && this.y < bottom)) return;
		this.gripping = undefined;
		this.y = onBox ? perch : bottom;
		const rebound = this.vy > 200 ? this.impact(this.vy, onBox ? .26 : .35, onBox ? 'perch' : 'floor') : 0;
		if (rebound >= 95) {
			this.vy = -rebound;
			this.vx *= this.retention(onBox ? .79 : .86);
			return;
		}
		// Let a low, fast throw skid to a stop or slide off the edge.
		this.vy = 0;
		const friction = (onBox ? 2900 : 2200) * dt;
		this.vx = Math.sign(this.vx) * Math.max(0, Math.abs(this.vx) - friction);
		if (!this.vx) this.settle(onBox, stage);
	}
}
