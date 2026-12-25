import type { Point, Surface } from './flight.ts';
import { smooth } from './drying.ts';
import { gravity } from './drops.ts';

export type Spot = Point & { tint: string; surface?: Surface; depth: number };

/** Sample across the entire perimeter when there is more ink than particles.
 * Every fragment starts on its own stain, directed away from its support. */
export function scatter(spots: Spot[], limit: number, random = Math.random) {
	if (!spots.length) return [];
	const count = Math.min(limit, Math.max(12, spots.length * 3));
	return Array.from({ length: count }, (_, index) => {
		const spot = spots[Math.floor(index * spots.length / count)];
		const { surface, depth } = spot;
		const normal = surface === 'left' ? 0 : surface === 'right' ? Math.PI :
			surface === 'ceiling' ? Math.PI / 2 : -Math.PI / 2;
		const angle = normal + (random() - .5) * (surface ? 2.6 : 4.2);
		const speed = 110 + random() * 510;
		return {
			...spot, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
			r: Math.min(5, .9 + Math.sqrt(depth) * (.3 + random())), life: 390 + 420 * random()
		};
	});
}

/** The final spray evaporates in flight, so clearing a stain cannot seed a new one. */
export function fragmentAt(piece: ReturnType<typeof scatter>[number], age: number) {
	const t = age / 1000;
	const travel = -Math.expm1(-2.2 * t) / 2.2;
	return {
		x: piece.x + piece.vx * travel, y: piece.y + piece.vy * travel + gravity * t * t * .35,
		scale: 1 - smooth((age / piece.life - .32) / .68)
	};
}
