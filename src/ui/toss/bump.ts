import { wetRim } from './rim.ts';
import { clamp, type Point } from './flight.ts';
import type { Strike } from './obstacles.ts';

// The button that goes back down stands on the line the bot keeps over the box, in the middle of it. The bot comes
// first there: where it sits, is carried or flies through, the button gives way along the line, as a thing pushed
// does, and comes back to its place once there is room; and hit hard enough, it is left with some of the bot on it
// for a while. The button is the conversation's own (`data-thread-down`), and only there while there is somewhere
// to go back down to: its presence is observed, and it moves by (`--thread-down-shift`).

/** How a thing on a rail is held to its place and comes to rest there, and how much room it keeps from what pushes it. */
export const rail = { hold: 210, calm: 24, room: 5, most: 1400 };

/** A thing that gives way along a line: how far it is from its place, and how fast it is going. */
export type Slid = { shift: number; speed: number };
type Track = { radius: number; boxLeft: number; boxRight: number; tab?: { left: number } };

/**
 * Moves it on by so long, in seconds: drawn back to its place, and never nearer to what pushes it than their sizes
 * allow. `home` is its place and `other` what pushes, both as points of the page; `reach` how near their middles may
 * come; `span` how far it may go to either side. Says how hard it was struck, where it was only just reached.
 */
export function slide(it: Slid, step: number, home: Point, other: (Point & { vx: number }) | undefined, reach: number, span: number): number {
	// With no time to move in, it is simply where it belongs, unless something is in the way: for whoever would rather nothing moved.
	if (step <= 0) it.shift = it.speed = 0;
	else {
		it.speed += (-rail.hold * it.shift - rail.calm * it.speed) * step;
		it.speed = clamp(it.speed, -rail.most, rail.most);
		it.shift += it.speed * step;
	}
	let struck = 0;
	if (other) {
		const across = home.x + it.shift - other.x;
		const up = home.y - other.y;
		const near = Math.hypot(across, up);
		if (near < reach && Math.abs(up) < reach) {
			// Out to the side it is already on; right over it, to the side it has more room on.
			const side = across !== 0 ? Math.sign(across) : it.shift <= 0 ? 1 : -1;
			const clear = Math.sqrt(reach * reach - up * up);
			const before = it.shift;
			it.shift = other.x + side * clear - home.x;
			// It takes the way of what struck it, where that was coming at it.
			const coming = other.vx * side;
			if (coming > Math.abs(it.speed)) {
				struck = coming;
				it.speed = side * Math.min(rail.most, coming * 0.9);
			} else if (Math.sign(it.speed) !== side) it.speed = 0;
			if (Math.abs(it.shift - before) < 0.01 && !struck) it.speed = 0;
		}
	}
	// It stays on the line: at either end of it, it stops.
	if (Math.abs(it.shift) > span) {
		it.shift = clamp(it.shift, -span, span);
		it.speed = 0;
	}
	return struck;
}

/** Whether it is where it belongs and still: nothing more is to be worked out until something moves. */
export const settled = (it: Slid, before: number) => Math.abs(it.speed) < 2 && Math.abs(it.shift - before) < 0.05;

export function bumper(row: HTMLElement, figure: () => HTMLElement | undefined, tint: () => string,
	reduced: MediaQueryList, edge?: () => HTMLElement | undefined) {
	const it: Slid = { shift: 0, speed: 0 };
	let frame = 0;
	let last = 0;
	let was: Point | undefined;
	let moving: { point: Point; stage: Track } | undefined;
	let stained = 0;
	// Several drops can arrive together. Decorate each control at most once per frame.
	const painted = new WeakMap<HTMLElement, CSSNumberish>();
	// Where the conversation is, of which the button is: the nearest thing around the line that has one.
	let around: Element | null | undefined;
	let downButton: HTMLElement | undefined;
	let rect: DOMRect | undefined;
	let measured: CSSNumberish | null = null;
	function bounds(down: HTMLElement) {
		const now = document.timeline.currentTime;
		if (now === null || measured !== now || !rect) {
			rect = down.getBoundingClientRect();
			measured = now;
		}
		return rect;
	}
	const button = () => {
		if (downButton?.isConnected) return downButton;
		rect = undefined;
		if (!around?.isConnected) {
			around = row.parentElement;
			while (around && !around.querySelector('.thread')) around = around.parentElement;
		}
		return downButton = around?.querySelector<HTMLElement>('[data-thread-down]') ?? undefined;
	};

	function step(now: number) {
		frame = 0;
		const down = button();
		if (!down) {
			it.shift = it.speed = 0;
			was = undefined;
			return;
		}
		const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
		last = now;
		const box = bounds(down);
		// Where it stands with nothing pushing it: where it is, less how far it has been pushed.
		const home = { x: box.left + box.width / 2 - it.shift, y: box.top + box.height / 2 };
		const bot = moving ? undefined : figure()?.getBoundingClientRect();
		const at = moving?.point ?? (bot && bot.width ? { x: bot.left + bot.width / 2, y: bot.top + bot.height / 2 } : undefined);
		const vx = at && was ? (at.x - was.x) / dt : 0;
		const vy = at && was ? (at.y - was.y) / dt : 0;
		was = at;
		const reach = (moving?.stage.radius ?? (bot?.width ?? 0) / 2) + box.width / 2 + rail.room;
		const line = moving ? undefined : row.getBoundingClientRect();
		const left = moving?.stage.boxLeft ?? line!.left;
		const right = moving?.stage.boxRight ?? line!.right;
		const limit = Math.min(right, moving?.stage.tab?.left ?? edge?.()?.getBoundingClientRect().left ?? right) - box.width / 2 - 4;
		const minimum = left + box.width / 2 + 4;
		const span = Math.max(0, home.x - minimum, limit - home.x);
		const before = it.shift;
		const struck = slide(it, reduced.matches ? 0 : dt, home, at && { ...at, vx: reduced.matches ? 0 : vx }, reach, span);
		const fit = clamp(home.x + it.shift, minimum, Math.max(minimum, limit));
		if (Math.abs(fit - home.x - it.shift) > .01) {
			it.shift = fit - home.x;
			it.speed = 0;
			// Trapped against the tab, pass to the other side of the bot.
			if (at && Math.hypot(fit - at.x, home.y - at.y) < reach) {
				const gap = Math.sqrt(reach ** 2 - (home.y - at.y) ** 2);
				const other = fit <= minimum ? at.x + gap : at.x - gap;
				if (other >= minimum && other <= limit) it.shift = other - home.x;
			}
		}
		if (reduced.matches) it.speed = 0;
		// Said only when it has moved: where it stands still, nothing of the page is worked out again for it.
		const shift = it.shift.toFixed(2) + 'px';
		if (down.style.getPropertyValue('--thread-down-shift') !== shift) down.style.setProperty('--thread-down-shift', shift);
		if (!reduced.matches && at && Math.max(struck, Math.abs(vy)) > 260 && Math.hypot(home.x + it.shift - at.x, home.y - at.y) <= reach + 1 && now - stained > 260) {
			stained = now;
			stain(down, Math.atan2(at.y - home.y, at.x - (home.x + it.shift)), clamp(Math.hypot(vx, vy) / 1800, 0.2, 1));
		}
		if (!settled(it, before)) frame = requestAnimationFrame(step);
	}

	const rims = new Map<'button' | 'tab', ReturnType<typeof wetRim>>();
	function stain(control: HTMLElement, from: number, force: number, across?: number, down?: number) {
		const frameTime = document.timeline.currentTime;
		if (frameTime !== null && painted.get(control) === frameTime) return;
		if (frameTime !== null) painted.set(control, frameTime);
		const circle = across === undefined;
		const key = circle ? 'button' : 'tab';
		const ink = resolved(tint(), control);
		let rim = rims.get(key);
		if (!rim || rim.control !== control || rim.width !== control.clientWidth || rim.height !== control.clientHeight || rim.tint !== ink) {
			rim?.clear();
			rim = wetRim(control, circle, ink);
			rims.set(key, rim);
		}
		const r = rim.height / 2;
		rim.add(across ?? r * (1 + Math.cos(from)), down ?? r * (1 + Math.sin(from)), force);
	}

	function clearStains() {
		for (const rim of rims.values()) rim.clear();
		rims.clear();
	}

	// Once it is done with, nothing wakes it again: not a frame that was already asked for elsewhere.
	let done = false;
	const wake = () => {
		if (frame || done) return;
		last = performance.now() - 16;
		frame = requestAnimationFrame(step);
	};

	// It may come while the bot sits where it would stand; and the room may change under both.
	const seen = new MutationObserver(() => { button(); wake(); });
	let watched: Element | undefined;
	const watch = () => {
		if (done) return;
		button();
		const thread = around?.querySelector('.thread') ?? undefined;
		if (thread === watched) return;
		seen.disconnect();
		watched = thread;
		if (thread) seen.observe(thread, { childList: true });
	};
	watch();
	const again = () => (watch(), wake());
	addEventListener('resize', again);
	wake();

	return {
		clearStains,
		button() {
			const box = downButton?.isConnected && bounds(downButton);
			if (box && box.width) return { x: box.left + box.width / 2, y: box.top + box.height / 2, radius: box.width / 2 };
		},
		knock(hit: Strike, force: number) {
			if (!downButton?.isConnected || reduced.matches) return;
			// Equal and opposite impulse along the rail. At the very top
			// the button yields towards the more open side.
			const push = Math.abs(hit.nx) < .1 ? (it.shift <= 0 ? .24 : -.24) : -hit.nx;
			it.speed = clamp(it.speed + push * force * rail.most, -rail.most, rail.most);
			stained = performance.now();
			stain(downButton, Math.atan2(hit.ny, hit.nx), force);
			wake();
		},
		hit(target: 'tab' | 'button', x: number, y: number, force: number) {
			const control = target === 'tab' ? edge?.() : downButton;
			if (!control?.isConnected || reduced.matches) return;
			const rect = target === 'button' ? bounds(control) : control.getBoundingClientRect();
			if (target === 'button') {
				stain(control, Math.atan2(y - rect.top - rect.height / 2, x - rect.left - rect.width / 2), force);
			} else {
				const across = clamp(x - rect.left, 0, rect.width);
				const down = y <= rect.top + 3 ? 0 : clamp(y - rect.top, 0, rect.height);
				stain(control, 0, force, across, down);
			}
		},
		burst() {
			const spots = Array.from(rims.values()).flatMap(rim => rim.spots());
			clearStains();
			return spots;
		},
		/** Something moved: where it stands is worked out again, for as long as it takes to come to rest. */
		wake() {
			moving = undefined;
			again();
		},
		move(point: Point, stage: Track) {
			moving = { point: { x: point.x, y: point.y }, stage };
			if (!watched?.isConnected) watch();
			if (downButton?.isConnected) wake();
		},
		destroy() {
			done = true;
			cancelAnimationFrame(frame);
			frame = 0;
			seen.disconnect();
			watched = undefined;
			removeEventListener('resize', again);
			clearStains();
			button()?.style.removeProperty('--thread-down-shift');
		}
	};
}

/** A colour as the page has it, where it is said by a name of the theme's. */
function resolved(tint: string, near: HTMLElement): string {
	if (!tint.startsWith('var(')) return tint;
	const probe = document.createElement('span');
	probe.style.color = tint;
	near.append(probe);
	const colour = getComputedStyle(probe).color;
	probe.remove();
	return colour;
}
