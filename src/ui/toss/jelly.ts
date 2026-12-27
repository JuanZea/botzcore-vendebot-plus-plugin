import { clamp, perchAt, type Point, type Stage, type Surface } from './flight.ts';
import { against, type Strike } from './obstacles.ts';

/** Outward pressure and tangential motion do different things to soft ink. */
export function rubbing(surface: Surface, pointer: Point, center: Point, velocity: Point, perch: number,
	normal?: Pick<Strike, 'nx' | 'ny'>, wet = 0) {
	const vertical = surface === 'left' || surface === 'right';
	const sign = surface === 'left' || surface === 'ceiling' ? -1 : 1;
	const nx = normal?.nx ?? (vertical ? -sign : 0);
	const ny = normal?.ny ?? (vertical ? 0 : -sign);
	const tangent = velocity.x * ny - velocity.y * nx;
	// The raised step itself exerts no extra finger pressure.
	const pushed = (center.x - pointer.x) * nx + (center.y - pointer.y) * ny;
	const travel = surface === 'perch' && Math.abs(pointer.y - perch) < Math.abs(pushed) ? pointer.y - perch : pushed;
	const load = clamp(travel / 18, 0, 1);
	const slip = Math.tanh(tangent / 670);
	const force = (.055 + .145 * load + .085 * Math.abs(slip)) * (1 - .12 * wet);
	const shear = slip * (.14 + .14 * load + .055 * wet);
	// Resolve the strain in the local normal and tangent. At 45 degrees
	// compression lives mostly in the off-diagonal part of the matrix.
	const cross = nx && ny ? -1.75 * nx * ny * force : 0;
	return { tangent, load, pressure: (ny * ny - .8 * nx * nx) * force,
		shearX: cross + shear * ny * ny, shearY: cross - shear * nx * nx };
}

// The pointer stays in control. Only a few pixels of the body lag behind,
// with a spring that can also absorb the momentum of a catch.
export class Jelly {
	x = 0;
	y = 0;
	// The rendered centre includes lag and the inset of the visible skin.
	centerX = 0;
	centerY = 0;
	tilt = 0;
	squash = 0;
	private vx = 0;
	private vy = 0;
	private stretch = 0;
	private angle = 0;
	private pressure = 0;
	private shearX = 0;
	private shearY = 0;
	private shearDelta = 0;
	private compressionSpeed = 0;
	private inset?: { left: number; right: number; top: number; bottom: number };

	// The seat includes transparent padding. Measure the unanimated SVG
	// path once per pickup, before applying the moving figure's transform.
	outline(box: Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>, stroke: number, size: number) {
		if (!box.width || !box.height || !size) return;
		const pad = (value: number) => clamp((value - stroke / 2) / size, 0, .27);
		this.inset = {
			left: pad(box.x), right: pad(size - box.x - box.width),
			top: pad(box.y), bottom: pad(size - box.y - box.height)
		};
	}

	catch(vx: number, vy: number) {
		const share = Math.min(.24, 430 / (Math.hypot(vx, vy) || 1));
		this.vx = vx * share;
		this.vy = vy * share;
	}

	// A taut strand lets go. Give back a little elastic energy without
	// changing the throw itself or moving the user's grip.
	peel(nx: number, ny: number, wet: number) {
		const impulse = 70 + 134 * wet;
		this.vx += nx * impulse;
		this.vy += ny * impulse;
		this.compressionSpeed += (nx * nx - ny * ny) * (2.2 + 3.5 * wet);
	}

	corner(nx: number, ny: number, force: number) {
		const cross = -1.75 * nx * ny * (.03 + .19 * force);
		this.shearX = this.shearY = cross;
	}

	/** Integrate in small steps to keep the response steady on slower displays. */
	advance(dt: number, vx: number, vy: number, held: boolean, pressure = 0, rub?: ReturnType<typeof rubbing>) {
		const speed = Math.hypot(vx, vy);
		const lag = held ? Math.min(.004, 6 / (speed || 1)) : 0;
		const steps = Math.ceil(dt * 120);
		for (let i = 0; i < steps; i++) {
			const h = dt / steps;
			this.vx -= ((this.x + vx * lag) * 1550 + 52 * this.vx) * h;
			this.vy -= ((this.y + vy * lag) * 1550 + 52 * this.vy) * h;
			this.x += this.vx * h;
			this.y += this.vy * h;
			if (held) {
				this.compressionSpeed += (1200 * (pressure - this.squash) - 47 * this.compressionSpeed) * h;
				this.squash += this.compressionSpeed * h;
			}
		}
		const ease = 1 - Math.exp(-dt * 24);
		if (held) {
			this.tilt += ((rub ? 0 : clamp(vx / 90, -15, 15)) - this.tilt) * ease;
			this.pressure = pressure;
		}
		this.shearX += ((rub?.shearX ?? 0) - this.shearX) * ease;
		this.shearY += ((rub?.shearY ?? 0) - this.shearY) * ease;
		this.shearDelta = Math.abs((rub?.shearX ?? 0) - this.shearX) + Math.abs((rub?.shearY ?? 0) - this.shearY);
		// A stretch axis is the same after half a turn. Follow the shorter arc.
		if (speed > 100) {
			const delta = Math.atan2(vy, vx) - this.angle;
			this.angle += (delta - Math.round(delta / Math.PI) * Math.PI) * ease;
		}
		const target = Math.min(held ? .09 : .18, speed / 17500);
		this.stretch += (target - this.stretch) * ease;
	}

	get moving() {
		return Math.abs(this.x) + Math.abs(this.y) > .05 || Math.abs(this.vx) + Math.abs(this.vy) > 2 ||
			Math.abs(this.tilt) > .1 || Math.abs(this.compressionSpeed) > .04 ||
			Math.abs(this.squash - this.pressure) + this.stretch + this.shearDelta > .002;
	}

	/** Keep the compressed side on the surface. The outer scale is in world
	 * coordinates, so a tilted bot still flattens parallel to the wall. */
	transform(point: Point, stage: Stage & { radius: number; originX: number; originY: number }, onPerch: boolean) {
		const { left, right, top, bottom, radius, originX, originY } = stage;
		const floor = onPerch ? perchAt(point.x, stage) : bottom;
		// Suppress only normal lag at contact. The tangential spring and
		// shear keep moving while the side pressed into the edge stays put.
		const near = (gap: number) => {
			const t = clamp(1 - gap / radius, 0, 1);
			return t * t * (3 - 2 * t);
		};
		const west = near(point.x - left), east = near(right - point.x);
		const north = near(point.y - top), south = near(floor - point.y);
		let edge: Strike | undefined, pressure = 0;
		if (stage.blocks) for (const block of stage.blocks) {
			const hit = against(point.x, point.y, radius * 2, block);
			if (!hit) continue;
			const gap = (point.x - hit.x) * hit.nx + (point.y - hit.y) * hit.ny - radius;
			const load = near(gap);
			if (load > pressure) { edge = hit; pressure = load; }
		}
		const pinned = Math.max(west, east, north, south, pressure);
		let lagX = this.x * (1 - Math.max(west, east));
		let lagY = this.y * (1 - Math.max(north, south));
		if (edge) {
			const into = pressure * (lagX * edge.nx + lagY * edge.ny);
			lagX -= edge.nx * into;
			lagY -= edge.ny * into;
		}
		const x = clamp(point.x + lagX, left, right);
		const y = clamp(point.y + lagY, top, floor);
		const sx = 1 + this.squash;
		const sy = 1 / sx;
		const contact = (at: number, lo: number, hi: number) => Math.max(0, radius - at + lo) - Math.max(0, radius - hi + at);
		let dx = x - originX + (sx - 1) * contact(x, left, right);
		let dy = y - originY + (sy - 1) * contact(y, top, floor);
		if (this.inset && pinned) {
			const pad = this.inset;
			const width = radius * 2;
			// Sink the outer skin into the wet line by a pixel. The seat
			// already overlaps the composer and must line up again at rest.
			dx += sx * ((pad.right * width + 1) * east - (pad.left * width + 1) * west);
			dy -= sy * (pad.top * width + 1) * north;
			dy += sy * (pad.bottom * width + 1) * south * (onPerch ? clamp(this.squash * 16, 0, 1) : 1);
			if (edge) {
				const { nx, ny } = edge;
				const rx = radius - width * (nx > 0 ? pad.left : pad.right);
				const ry = radius - width * (ny > 0 ? pad.top : pad.bottom);
				// The support radius of the ellipse after both transforms.
				// Ignoring the shear opens up a gap on a diagonal press.
				const u = nx * sx + ny * sy * this.shearY;
				const v = ny * sy + u * this.shearX;
				const extent = Math.hypot(rx * u, ry * v);
				const sink = (radius - extent + 1) * pressure;
				dx -= nx * sink;
				dy -= ny * sink;
			}
		}
		this.centerX = originX + dx;
		this.centerY = originY + dy;
		const tilt = this.tilt * (1 - pinned);
		const room = Math.max(0, Math.min(x - left, right - x, y - top, floor - y, (1 - pressure) * radius));
		const stretch = 1 + this.stretch * Math.min(1, room / radius) * Math.max(0, 1 - Math.abs(this.squash) * 6);
		let base = `translate3d(${dx}px,${dy}px,0) scale(${sx},${sy})`;
		// Shear parallel to the contacted edge. The back of the body drags
		// while the face follows the hand. The determinant stays one in corners.
		if (Math.abs(this.shearX) + Math.abs(this.shearY) > .001) {
			base += ` matrix(1,${this.shearY},${this.shearX},${1 + this.shearX * this.shearY},0,0)`;
		}
		if (stretch < 1.002) return `${base} rotate(${tilt}deg)`;
		const angle = this.angle * 180 / Math.PI;
		return `${base} rotate(${angle}deg) scale(${stretch},${1 / stretch}) rotate(${tilt - angle}deg)`;
	}
}
