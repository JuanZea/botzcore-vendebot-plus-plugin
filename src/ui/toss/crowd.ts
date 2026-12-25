import type { Point } from './flight.ts';

// Los que comparten un campo se notan: el que vuela choca con los demás, y al que está sentado lo tira. Pesan todos lo mismo, y
// en el choque cada uno se lleva lo que traía el otro en esa dirección, menos lo que se pierde en aplastarse.

/** Uno de los que están: dónde anda, a qué velocidad y si se le puede mover (en la mano de alguien, no). */
export type Someone = {
	radius: number;
	where: () => Point | undefined;
	speed: () => Point;
	held: () => boolean;
	seated: () => boolean;
	/** Le dan: sale, o sigue volando, a esa velocidad. */
	shove: (speed: Point) => void;
};
export type Hit = { x: number; y: number; force: number; speed: Point; apart: Point; other: Someone };

/** Lo que conservan al chocar, y lo despacio que ha de ir algo para no levantar a uno sentado. */
const bounce = 0.8;
const gentle = 150;

export class Crowd {
	#all = new Set<Someone>();
	join(one: Someone) {
		this.#all.add(one);
		return () => void this.#all.delete(one);
	}

	/** Con quién choca ahora uno que va por ahí a esa velocidad, si se acercan. Mueve al otro, y dice cómo queda él. */
	meet(self: Someone, at: Point, going: Point): Hit | undefined {
		for (const other of this.#all) {
			if (other === self) continue;
			const there = other.where();
			if (!there) continue;
			const reach = (self.radius + other.radius) * 0.9;
			let [nx, ny] = [at.x - there.x, at.y - there.y];
			const far = Math.hypot(nx, ny);
			if (far >= reach) continue;
			[nx, ny] = far > 0.01 ? [nx / far, ny / far] : [0, -1];
			const its = other.speed();
			const closing = (its.x - going.x) * nx + (its.y - going.y) * ny;
			if (closing <= 0) continue;
			const fixed = other.held() || (other.seated() && closing < gentle);
			const push = (fixed ? 1 : 0.5) * (1 + bounce) * closing;
			// Uno sentado no puede ir hacia abajo, que está el campo: lo que le empuja ahí le hace saltar.
			if (!fixed) {
				const [vx, vy] = [its.x - nx * push, its.y - ny * push];
				other.shove(other.seated() ? { x: vx, y: -Math.abs(vy) * 0.7 - Math.min(520, closing * 0.35) } : { x: vx, y: vy });
			}
			const out = reach - far;
			return {
				x: there.x + nx * other.radius,
				y: there.y + ny * other.radius,
				force: Math.min(1, closing / 2200),
				speed: { x: going.x + nx * push, y: going.y + ny * push },
				apart: { x: nx * out, y: ny * out },
				other
			};
		}
	}

	/** Quién está sentado donde uno acaba de caer. */
	under(self: Someone, at: Point): { other: Someone; side: number } | undefined {
		for (const other of this.#all) {
			const there = other !== self && other.seated() ? other.where() : undefined;
			if (there && Math.abs(there.x - at.x) < (self.radius + other.radius) * 0.85) return { other, side: there.x >= at.x ? 1 : -1 };
		}
	}
}
