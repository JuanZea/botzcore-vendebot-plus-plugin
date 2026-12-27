import type { Point } from './flight.ts';
import { smooth } from './drying.ts';
import type { Pop } from './inkPlay.ts';
import { blank, scrap, sized } from './paint.ts';

// The spray lives in the miniature's coordinate system, even if its seat
// moves during the burst. The upward fan gets more room than the rebound.
export const areas = {
	jet: { half: 112, above: 194, below: 46 },
	whirl: { half: 116, above: 148, below: 72 },
	crown: { half: 160, above: 146, below: 80 }
};

type Room = { left: number; right: number; above: number };

export function plume(pop: Pop, limited: boolean, random = Math.random, room?: Room) {
	const jet = pop.shape === 'jet', whirl = pop.shape === 'whirl';
	const { half, above } = areas[pop.shape];
	const left = Math.min(half, room?.left ?? half);
	const right = Math.min(half, room?.right ?? half);
	const bias = .35 * (right - left);
	const spread = 1 - Math.abs(bias) / half;
	const height = Math.min(1, Math.max(0, room?.above ?? above) / above);
	const bend = (Math.abs(bias) > 10 ? Math.sign(bias) : pop.spin) * (jet ? 10 : 4);
	const arms = limited ? 6 : 8;
	const power = .8 + .2 * pop.force;
	// One lobe and up to two trailing beads per arm. Stratified angles
	// keep a readable silhouette without doing any pairwise separation.
	const drops = Array.from({ length: arms * (limited ? 2 : 3) }, (_, i) => {
		const layer = Math.floor(i / arms), index = i % arms;
		const u = (index + .5 + .72 * (random() - .5)) / arms;
		const reach = power * (.76 + .24 * random()) * (layer === 2 ? .64 : 1);
		let dx, dy;
		if (whirl) {
			const turn = (index >> 1) / (arms / 2);
			const angle = (index % 2) * Math.PI - pop.spin * (turn * 2.5 + .32 * layer + .2 * random());
			const radius = (100 - turn * 56) * reach;
			dx = Math.cos(angle) * radius;
			dy = Math.sin(angle) * radius;
		} else if (jet) {
			const side = 2 * u - 1;
			dx = side * (68 + 30 * random()) * reach;
			dy = -(190 - 97 * Math.abs(side)) * reach;
		} else {
			const angle = Math.PI * (u * 1.12 - .06);
			dx = -Math.cos(angle) * 143 * reach;
			dy = -(Math.sin(angle) * .86 + .09) * 143 * reach;
		}
		return {
			dx, dy, delay: random() * .028 + layer * .046, fall: 52 + random() * 26,
			size: layer ? 1.35 + 1.45 * random() : 4.1 + 2.05 * random(),
			turn: .46 + .144 * random(), head: !layer,
			x: 0, y: 0, r: 0, long: 0, neck: 0
		};
	});

	// Sample absolute time. A late frame, including one after tab restore,
	// never has to integrate missed steps or replay a burst of particles.
	function pose(t: number) {
		const turn = whirl ? pop.spin * (4.65 * t + 1.45 * smooth((t - .52) / .48)) : 0;
		const c = Math.cos(turn), s = Math.sin(turn);
		for (const drop of drops) {
			const age = t - drop.delay;
			if (age <= 0 || t >= 1) { drop.r = 0; continue; }
			const out = 1 - Math.max(0, 1 - age * 1.64) ** 3;
			const home = drop.head ? smooth((t - drop.turn) / (.985 - drop.turn)) : 0;
			const shrink = drop.head ? 1 - smooth((t - .9) / .09) : 1 - smooth((age - drop.turn + .06) / .32);
			const r = drop.r = drop.size * smooth(age * 13) * shrink;
			if (!r) continue;
			const arc = 4 * home * (1 - home);
			drop.long = r * (1 + .75 * (1 - out) ** 2 + .68 * arc);
			// Aim into the room on narrow screens. Reflect the overshoot
			// before gathering, so a returning bead doesn't bounce twice.
			let x = ((drop.dx * c - drop.dy * s) * spread + bias) * out;
			if (x < drop.long - left) x = (drop.long - left) * 1.56 - x * .56;
			else if (x > right - drop.long) x = (right - drop.long) * 1.56 - x * .56;
			const y = whirl ? (drop.dy * c + drop.dx * s) * .64 - 66 : drop.dy;
			drop.x = x * (1 - home) + bend * arc;
			drop.y = (y * out * height + age * age * drop.fall) * (1 - home) + 6 * home;
			drop.neck = drop.head ? 1 - smooth((age - .104) / .102) + smooth((home - .52) / .4) : 0;
		}
	}
	return { drops, pose };
}

// Two concave sides make a tapered thread, first pulled out of the
// centre and later pulled back into it. Keep the same winding as the
// ovals so the entire splash can be filled in a single path.
function thread(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, neck: number, cy: number, spin: number) {
	const dy = y - cy;
	const d = Math.sqrt(x * x + dy * dy);
	if (d < 2 * r) return;
	const nx = dy / d, ny = -x / d;
	const start = 1 - neck, width = r * neck;
	const bend = (spin ? spin * .27 * d : -.04 * x) * neck * neck;
	const ax = start * x, ay = cy + start * dy;
	const bx = x * (1 - .73 * neck) + nx * bend, by = y - dy * .73 * neck + ny * bend;
	const cx = x * (1 - .26 * neck) + nx * bend, end = y - dy * .26 * neck + ny * bend;
	// A neck that is still joined flares into the core. Once released,
	// round off the thin trailing end instead of slicing it straight.
	const root = width * (.33 + smooth((neck - .82) / .18));
	const tip = width * .85;
	ctx.moveTo(ax + nx * root, ay + ny * root);
	ctx.bezierCurveTo(bx, by, cx, end, x + nx * tip, y + ny * tip);
	ctx.lineTo(x - nx * tip, y - ny * tip);
	ctx.bezierCurveTo(cx, end, bx, by, ax - nx * root, ay - ny * root);
	ctx.quadraticCurveTo(ax + ny * root * 2, ay - nx * root * 2, ax + nx * root, ay + ny * root);
	ctx.closePath();
}

const circle = 2 * Math.PI;

export function bloom(figure: HTMLElement, tint: string, pop: Pop, limited: boolean, origin: Point, roof: number) {
	const { half, above, below } = areas[pop.shape];
	const canvas = blank('burst', {
		position: 'absolute', left: '50%', top: '50%', transform: `translate(${-half}px,${-above}px)`
	});
	const dpi = sized(canvas, half * 2, above + below, limited ? 1 : 1.5);
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	const view = window.visualViewport;
	const left = origin.x - (view?.offsetLeft ?? 0);
	const { pose, drops } = plume(pop, limited, Math.random, {
		left, right: (view?.width ?? innerWidth) - left, above: origin.y - Math.max(roof, view?.offsetTop ?? 0)
	});
	ctx.setTransform(dpi, 0, 0, dpi, half * dpi, above * dpi);
	figure.append(canvas);
	return {
		paint(age: number) {
			const t = age / pop.duration;
			if (t >= 1) return false;
			pose(t);
			ctx.clearRect(-half, -above, half * 2, above + below);
			const back = smooth((t - .73) / .255);
			const core = 15 * (1 - smooth(t / .235)) + 8 * back;
			const cy = 6 * back;
			ctx.fillStyle = tint;
			ctx.beginPath();
			if (core) ctx.arc(0, cy, core, 0, circle);
			for (const { x, y, r, long, neck } of drops) {
				if (r < .14) continue;
				if (neck > .04) thread(ctx, x, y, r, neck, cy, pop.shape === 'whirl' ? pop.spin : 0);
				ctx.moveTo(x, y);
				ctx.ellipse(x, y, long, r * Math.sqrt(r / long), Math.atan2(y - cy, x), 0, circle);
			}
			ctx.fill();
			ctx.fillStyle = 'rgba(255,255,255,.65)';
			ctx.beginPath();
			for (const { x, y, r, head } of drops) {
				if (!head) break;
				if (r < 2) continue;
				ctx.moveTo(x - r * .31, y - r * .38);
				ctx.ellipse(x - r * .31, y - r * .38, r * .3, r * .15, -.62, 0, circle);
			}
			ctx.fill();
			return true;
		},
		close: () => scrap(canvas)
	};
}
