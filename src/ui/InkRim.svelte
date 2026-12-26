<script lang="ts">
	import { tintOf, type Mood } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { crm } from '../crm/crm.svelte';

	// La tinta de un bot rodeando la fila del chat en que está: se ve de lejos, y de qué color, quién anda ahí y en qué. Leyendo,
	// unas gotas gordas dan la vuelta despacio; pensando, el borde respira en el sitio; escribiendo, corre y salpica. Al acabar, se seca.
	// Es un lienzo del tamaño de la fila: no mueve nada de la página, y solo existe mientras hay algo que contar.
	let { now, whole = false }: { now?: { bot: string; mood: Mood }; /** Si ya está entera desde el principio, y se va de golpe con lo que rodea. */ whole?: boolean } = $props();
	// Mientras se seca ya no hay nada que contar: vale lo último.
	let last: typeof now;
	const { bot, mood } = $derived((last = now ?? last)!);
	const who = $derived(crm.bot(bot));
	/** De cada estado: lo gruesa que va la tinta, lo que crecen las gotas, lo que corren (px/s) y cuánto salpica (por segundo). */
	const ways: Partial<Record<Mood, [base: number, drop: number, speed: number, spray: number]>> = {
		searching: [2.2, 6, 70, 0.6],
		recalling: [2.2, 6, 55, 0.4],
		thinking: [3, 5, 18, 0.8],
		conferring: [2.6, 7, 90, 1.5],
		talking: [3, 8.5, 190, 7]
	};
	const way = $derived(ways[mood] ?? ways.searching!);

	let canvas: HTMLCanvasElement;
	/** Cuánta tinta hay, de nada a toda: sube al llegar y baja al irse. */
	let full = untrack(() => (whole ? 1 : 0));
	function ink(_: Element) {
		return { duration: whole ? 0 : 460, tick: (t: number) => (full = t) };
	}

	type Bead = { x: number; y: number; vx: number; vy: number; r: number; age: number };
	$effect(() => {
		const pen = canvas.getContext('2d')!;
		const still = prefersReducedMotion.current;
		let [width, height] = [0, 0];
		const round = 13;
		const fit = new ResizeObserver(() => {
			[width, height] = [canvas.offsetWidth, canvas.offsetHeight];
			const dense = Math.min(2, devicePixelRatio);
			canvas.width = Math.round(width * dense);
			canvas.height = Math.round(height * dense);
			pen.scale(dense, dense);
		});
		fit.observe(canvas);
		const colour = getComputedStyle(canvas).color;
		const drops = [0, 0.19, 0.43, 0.61, 0.82].map((at, index) => ({ at, wide: 15 + ((index * 7) % 12), tall: 0.65 + ((index * 37) % 40) / 100, pace: 0.85 + ((index * 13) % 5) / 14 }));
		const beads: Bead[] = [];
		let [base, tall, speed, spray] = untrack(() => way);
		let frame = 0;
		let last = performance.now();

		/** El punto del canto a esa distancia de la esquina, y hacia dónde queda dentro. */
		function edge(s: number): [x: number, y: number, nx: number, ny: number] {
			const [w, h] = [width - 2 * round, height - 2 * round];
			const arc = (Math.PI / 2) * round;
			const corners: [number, number, number][] = [[width - round, round, -Math.PI / 2], [width - round, height - round, 0], [round, height - round, Math.PI / 2], [round, round, Math.PI]];
			for (let side = 0; side < 4; side++) {
				const long = side % 2 ? h : w;
				if (s <= long) return side === 0 ? [round + s, 0, 0, 1] : side === 1 ? [width, round + s, -1, 0] : side === 2 ? [width - round - s, height, 0, -1] : [0, height - round - s, 1, 0];
				s -= long;
				if (s <= arc) {
					const [cx, cy, from] = corners[side];
					const turn = from + s / round;
					return [cx + Math.cos(turn) * round, cy + Math.sin(turn) * round, -Math.cos(turn), -Math.sin(turn)];
				}
				s -= arc;
			}
			return [round, 0, 0, 1];
		}

		function draw(now: number) {
			const step = Math.min(0.05, (now - last) / 1000);
			last = now;
			// De un estado a otro se pasa poco a poco, como la tinta.
			const ease = 1 - Math.exp(-step * 5);
			const [toBase, toTall, toSpeed, toSpray] = way;
			base += (toBase - base) * ease;
			tall += (toTall - tall) * ease;
			speed += (toSpeed - speed) * ease;
			spray = toSpray;
			pen.clearRect(0, 0, width, height);
			const around = 2 * (width + height) - 8 * round + 2 * Math.PI * round;
			if (width > 2 * round && height > 2 * round) {
				const time = now / 1000;
				const wave = (2 * Math.PI) / around;
				for (const drop of drops) drop.at = (drop.at + (speed * drop.pace * step) / around) % 1;
				const count = Math.ceil(around / 6);
				const points: [number, number][] = [];
				for (let index = 0; index < count; index++) {
					const s = (index / count) * around;
					let deep = base + Math.sin(s * wave * 9 + time * 1.7) * 0.8 + Math.sin(s * wave * 17 - time * 2.3) * 0.6;
					for (const drop of drops) {
						let off = Math.abs(s - drop.at * around);
						off = Math.min(off, around - off) / drop.wide;
						if (off < 3) deep += tall * drop.tall * (1 + 0.22 * Math.sin(time * 4 + drop.wide)) * Math.exp(-off * off);
					}
					const [x, y, nx, ny] = edge(s);
					points.push([x + nx * deep * full, y + ny * deep * full]);
				}
				pen.fillStyle = colour;
				pen.beginPath();
				pen.roundRect(0, 0, width, height, round);
				const middle = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
				pen.moveTo(...middle(points[count - 1], points[0]));
				for (let index = 0; index < count; index++) pen.quadraticCurveTo(...points[index], ...middle(points[index], points[(index + 1) % count]));
				pen.closePath();
				pen.fill('evenodd');

				// El brillo de las gotas gordas, que es lo que las hace parecer mojadas.
				pen.strokeStyle = 'rgb(255 255 255 / 0.5)';
				pen.lineCap = 'round';
				pen.lineWidth = 1.4;
				for (const drop of drops) {
					if (drop.tall * tall * full < 4) continue;
					const s = drop.at * around;
					const [ax, ay, anx, any] = edge((s + around - 6) % around);
					const [bx, by, bnx, bny] = edge(s);
					const deep = (base + tall * drop.tall) * 0.52 * full;
					pen.beginPath();
					pen.moveTo(ax + anx * deep, ay + any * deep);
					pen.lineTo(bx + bnx * (deep + 0.8), by + bny * (deep + 0.8));
					pen.stroke();
				}

				if (!still && full > 0.6 && beads.length < 14 && Math.random() < spray * step) {
					const drop = drops[Math.floor(Math.random() * drops.length)];
					const [x, y, nx, ny] = edge(drop.at * around);
					const push = 26 + Math.random() * 34;
					beads.push({ x: x + nx * 7, y: y + ny * 7, vx: nx * push + ny * -push * 0.9, vy: ny * push + nx * push * 0.9, r: 1.1 + Math.random() * 1.7, age: 0 });
				}
				for (let index = beads.length - 1; index >= 0; index--) {
					const bead = beads[index];
					bead.age += step * 1.7;
					if (bead.age >= 1) {
						beads.splice(index, 1);
						continue;
					}
					bead.vy += 60 * step;
					bead.x += bead.vx * step;
					bead.y += bead.vy * step;
					pen.beginPath();
					pen.arc(bead.x, bead.y, bead.r * (1 - bead.age * bead.age) * full, 0, 2 * Math.PI);
					pen.fill();
				}
			}
			// Quieta para quien prefiere menos movimiento: solo se dibuja mientras llega o se va.
			if (!still || full < 1) frame = requestAnimationFrame(draw);
		}
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			fit.disconnect();
		};
	});
</script>

{#if who}<canvas bind:this={canvas} aria-hidden="true" style:color={tintOf(who.look)} transition:ink|global></canvas>{/if}

<style>
	canvas {
		position: absolute;
		inset: 0;
		z-index: 1;
		width: 100%;
		height: 100%;
		border-radius: 13px;
		pointer-events: none;
	}
	/* En el teléfono la fila va de lado a lado: la tinta deja un poco de aire. */
	@media (width < 48rem) {
		canvas {
			inset: 2px 5px;
			width: calc(100% - 10px);
			height: calc(100% - 4px);
		}
	}
</style>
