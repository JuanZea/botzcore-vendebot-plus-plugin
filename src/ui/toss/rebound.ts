import type { Aim, Contact, Impact, Point } from './flight.ts';
import { smooth } from './drying.ts';

// One little flourish per throw. Skidding, hitting two faces of a corner
// at once and the small settling hops never extend a run.
export class Rally {
	private last?: Impact;
	private when = 0;
	private count = 0;

	hit(hit: Impact, now: number) {
		if (this.count === 3 || hit.force < .3) return false;
		const previous = this.last;
		if (now - this.when > 1100) this.count = 0;
		else if (previous) {
			const same = previous.surface === hit.surface && previous.obstacle?.target === hit.obstacle?.target;
			const near = (hit.x - previous.x) ** 2 + (hit.y - previous.y) ** 2 < 72 ** 2;
			if (same || near) return false;
		}
		this.when = now;
		this.last = hit;
		return ++this.count === 3;
	}
}

export function normal(contact: Contact | Impact, tabRight?: number) {
	if (contact.obstacle) return contact.obstacle;
	const { surface } = contact;
	if ('shoulder' in contact && contact.shoulder) return { nx: contact.x === tabRight ? 1 : -1, ny: 0 };
	if (surface === 'left' || surface === 'right') return { nx: surface === 'left' ? 1 : -1, ny: 0 };
	return { nx: 0, ny: surface === 'ceiling' ? 1 : -1 };
}

// The pointer rides on the face while dragging. Look along the gesture
// instead, removing the part blocked by an edge. At rest, yield the gaze
// back to the companion's ordinary expressions.
export function leading(speed?: Point, contact?: Contact): Aim | undefined {
	if (!speed) return;
	let { x, y } = speed;
	if (contact) {
		const { nx, ny } = normal(contact);
		const into = Math.min(0, x * nx + y * ny);
		x -= into * nx;
		y -= into * ny;
	}
	const length = Math.hypot(x, y);
	if (length >= 260) return { x: x / length, y: y / length, brace: false };
}

export type Glint = Point & { nx: number; ny: number; born: number; tint: string };

// Three small highlights spring from the last splash and fade in place.
export function glint(ctx: CanvasRenderingContext2D, flash: Glint, now: number, dirty: number[]) {
	const age = now - flash.born;
	if (age >= 480) return false;
	ctx.fillStyle = '#fffce5';
	ctx.strokeStyle = flash.tint;
	ctx.lineWidth = 1.3;
	const { nx, ny } = flash;
	for (let i = 0; i < 3; i++) {
		const t = (age - i * 40) / 400;
		if (t <= 0 || t >= 1) continue;
		const u = 1 - (1 - t) ** 3;
		const s = i === 0 ? -1 : i === 1 ? 1 : -.28;
		const across = s * (11 + 18 * u);
		const out = (i === 2 ? 23 : 15) * u;
		const x = flash.x + nx * out + ny * across;
		const y = flash.y + ny * out - nx * across - u * 7;
		const size = (i === 0 ? 6 : 4.5) * smooth(t * 6) * (1 - t * t);
		const thin = size * .16;
		ctx.globalAlpha = 1 - smooth((t - .48) / .52);
		ctx.beginPath();
		ctx.moveTo(x, y - size);
		ctx.quadraticCurveTo(x + thin, y - thin, x + size, y);
		ctx.quadraticCurveTo(x + thin, y + thin, x, y + size);
		ctx.quadraticCurveTo(x - thin, y + thin, x - size, y);
		ctx.quadraticCurveTo(x - thin, y - thin, x, y - size);
		ctx.closePath();
		ctx.stroke();
		ctx.fill();
		dirty.push(x - 9, y - 9, 18, 18);
	}
	return true;
}

// When wet ink is pulled away, a single neck follows the skin. Surface
// tension breaks it both on a quick stretch and on a slow lift and hold.
export type Bridge = Glint & { depth: number };
export function neck(bridge: Bridge, x: number, y: number, now: number) {
	const { nx, ny, depth } = bridge;
	const dx = x - bridge.x, dy = y - bridge.y;
	const along = dx * ny - dy * nx;
	const height = dx * nx + dy * ny;
	const age = Math.max(0, now - bridge.born);
	const tension = Math.max(age / (112 + depth * 4), Math.hypot(along, Math.max(0, height - 16)) / (20 + depth * 1.4));
	if (height < 4 || tension >= 1) return;
	const root = 4 + depth * .46;
	// Keep a subpixel thread visible down to the snap, even at 1×.
	const pinch = .36 + (root * .57 - .36) * (1 - smooth(tension));
	return { along, height, root, pinch };
}

// At maximum depth the centre can travel 39.6px along the lip and
// 55.6px out from it. Allow the half-width of the root and antialiasing.
export const threadSize = { width: 96, height: 58 };

export function drawBridge(ctx: CanvasRenderingContext2D, tint: string, shape: NonNullable<ReturnType<typeof neck>>) {
	const { along: x, height: y, root: r, pinch: p } = shape;
	const mid = y * .58;
	ctx.beginPath();
	ctx.moveTo(-r, 0);
	ctx.bezierCurveTo(-p, 2, x * .5 - p, mid * .74, x * .5 - p, mid);
	ctx.bezierCurveTo(x * .5 - p, y * .82, x - r * .6, y * .7, x - r * .66, y);
	ctx.lineTo(x + r * .66, y);
	ctx.bezierCurveTo(x + r * .6, y * .7, x * .5 + p, y * .82, x * .5 + p, mid);
	ctx.bezierCurveTo(x * .5 + p, mid * .74, p, 2, r, 0);
	ctx.closePath();
	ctx.fillStyle = tint;
	ctx.fill();
}
