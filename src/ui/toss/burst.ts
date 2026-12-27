import type { Point, Surface } from './flight.ts';
import type { Pop } from './inkPlay.ts';
import { smooth } from './drying.ts';
import { gravity } from './drops.ts';

export type Spot = Point & { tint: string; surface?: Surface; depth: number; nx?: number; ny?: number };

/** Sample across the entire perimeter when there is more ink than particles.
 * Every fragment starts on its own stain, directed away from its support. */
export function scatter(spots: Spot[], limit: number, random = Math.random, pop?: Pop, origin?: Point) {
	if (!spots.length) return [];
	const count = Math.min(limit, Math.max(12, spots.length * 3));
	const duration = pop?.duration || 810;
	const jet = pop?.shape === 'jet', spin = pop?.shape === 'whirl' ? pop.spin : 0;
	const impulse = pop ? .78 + .32 * pop.force : 1;
	return Array.from({ length: count }, (_, index) => {
		const spot = spots[Math.floor(index * spots.length / count)];
		const { surface, depth, nx, ny } = spot;
		const normal = nx !== undefined && ny !== undefined ? Math.atan2(ny, nx) :
			surface === 'left' ? 0 : surface === 'right' ? Math.PI :
			surface === 'ceiling' ? Math.PI / 2 : -Math.PI / 2;
		const width = jet ? 1.45 : spin ? 1.85 : surface || nx !== undefined ? 2.6 : 4.2;
		const angle = normal + (random() - .5) * width + spin * .46;
		const speed = (110 + random() * 510) * impulse;
		// The pressure wave reaches the far wall last. Stagger the spray
		// within the same time window as the miniature's return.
		const delay = origin ? Math.min(duration * .17, .144 * Math.hypot(spot.x - origin.x, spot.y - origin.y)) : 0;
		return {
			...spot, angle, delay, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
			r: Math.min(5, .9 + Math.sqrt(depth) * (.3 + random())),
			life: delay + (duration - delay) * (.48 + .52 * random())
		};
	});
}

/** The final spray contracts in flight, so clearing a stain cannot seed a new one. */
export function fragmentAt(piece: ReturnType<typeof scatter>[number], age: number, frame = { x: 0, y: 0, scale: 1 }) {
	const ms = Math.max(0, age - piece.delay);
	const t = ms / 1000;
	const travel = -Math.expm1(-2.2 * t) / 2.2;
	frame.x = piece.x + piece.vx * travel;
	frame.y = piece.y + piece.vy * travel + gravity * t * t * .35;
	frame.scale = 1 - smooth((ms / (piece.life - piece.delay) - .32) / .68);
	return frame;
}
