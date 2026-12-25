// Dibuja los fondos de los chats (src/ui/dibujos*.svg), uno por plataforma: muchos dibujitos de línea, sueltos y ladeados, que se
// repiten sin que se note la costura. Son iconos de Lucide (licencia ISC), colocados aquí. Se corre a mano: bun scripts/dibujos.ts
import { readFileSync, writeFileSync } from 'node:fs';

const side = 560;
const list = (names: string) => names.split(' ');
/** De qué va cada fondo: lo que se dibuja grande y lo que va entre medias. El primero es el de WhatsApp y el equipo: de todo un poco. */
const walls: Record<string, { seed: number; big: string[]; small: string[] }> = {
	dibujos: {
		seed: 20,
		big: list('coffee sofa armchair lamp-desk shopping-bag shopping-cart gift package-open truck store smartphone camera pizza ice-cream-cone cake cat dog bird fish flower-2 tree-palm umbrella sun rocket plane car compass tent guitar headphones gamepad-2 puzzle book-open palette lightbulb crown watch alarm-clock banana cherry apple croissant popcorn sandwich trophy ghost rabbit turtle snail squirrel sprout sailboat party-popper hamburger grape rat panda shirt piggy-bank radio megaphone luggage globe cup-soda origami message-circle-heart'),
		small: list('tag star heart key gem leaf clover cookie donut candy moon map-pin mail mic bone footprints paw-print dice-5 thumbs-up wallet plug pencil scissors send bell anchor')
	},
	// Reacciones, juegos y pegatinas.
	'dibujos-messenger': {
		seed: 7,
		big: list('thumbs-up face-slightly-smiling face-grinning sticker message-circle-heart party-popper gamepad-2 heart ghost rocket cat dog balloon gift cake pizza headphones message-circle video rainbow ice-cream-cone popcorn donut paw-print'),
		small: list('heart star zap eighth-notes face-slightly-smiling bell candy lollipop sparkles send thumbs-up cherry')
	},
	// Fotos, historias y lo que sale en ellas.
	'dibujos-instagram': {
		seed: 11,
		big: list('camera image aperture film clapperboard heart sun flower-2 tree-palm palette glasses crown gem wand-sparkles brush eighth-notes ice-cream-cone coffee cherry smartphone video cat umbrella flower balloon'),
		small: list('heart sparkles star bookmark send at-sign hash map-pin eighth-notes face-slightly-smiling gem flower')
	},
	// Lo que se compra y se vende de segunda mano, y llevarlo a casa.
	'dibujos-marketplace': {
		seed: 3,
		big: list('store sofa armchair lamp-desk person-cycling car truck package shopping-bag shopping-cart refrigerator washing-machine guitar tv house bed shirt baby handshake hand-coins drill watch lamp gamepad-2 hammer camera'),
		small: list('tag tags map-pin key-round wallet star wrench ruler message-circle key bell tag')
	},
	// Escritorio y correo.
	'dibujos-correo': {
		seed: 5,
		big: list('mail mail-open inbox file-text notebook-pen briefcase calendar newspaper coffee feather signature folder archive book-open lamp-desk stamp sticky-note send glasses monitor'),
		small: list('paperclip at-sign pen-line pin bookmark pencil clock mail scissors stamp')
	},
	// Hablar y escuchar.
	'dibujos-llamada': {
		seed: 9,
		big: list('phone phone-call headphones mic voicemail volume-2 ear radio megaphone smartphone audio-lines message-circle notebook-pen coffee calendar'),
		small: list('phone bell mic clock pen-line hash volume-2 audio-lines')
	}
};
const specks = ['M12 4v16M4 12h16', 'M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12', 'M5 5l14 14M19 5L5 19', 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.800-2.200z', 'M4 12h16'];

let seed = 0;
const chance = () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Node = [tag: string, attributes: Record<string, string>];
const drawn = (name: string) => {
	const said = readFileSync(`node_modules/@lucide/svelte/dist/icons/${name}.svelte`, 'utf8').match(/__iconData = (\{[\s\S]*?\});?\s*\/\*\*/)![1];
	const { node: nodes }: { node: Node[] } = new Function(`return (${said})`)();
	return nodes.map(([tag, all]) => `<${tag} ${Object.entries(all).filter(([key]) => key !== 'fill').map(([key, value]) => `${key}="${value}"`).join(' ')}/>`).join('');
};

type Put = { x: number; y: number; r: number };
let put: Put[] = [];
let out = '';
/** Busca un hueco libre para algo de ese tamaño, contando con lo que asoma por el otro lado, y lo dibuja. */
function place(inside: string, size: number, gap: number, tries: number): boolean {
	const r = size * 0.56;
	for (let at = 0; at < tries; at++) {
		const x = chance() * side;
		const y = chance() * side;
		const far = (a: number, b: number) => Math.min(Math.abs(a - b), side - Math.abs(a - b));
		if (put.some((one) => Math.hypot(far(one.x, x), far(one.y, y)) < one.r + r + gap)) continue;
		put.push({ x, y, r });
		const turn = Math.round((chance() - 0.5) * 56);
		const scale = size / 24;
		// Lo que asoma por un borde entra por el contrario.
		for (const dx of [-side, 0, side])
			for (const dy of [-side, 0, side]) {
				const [cx, cy] = [x + dx, y + dy];
				if (cx < -r || cx > side + r || cy < -r || cy > side + r) continue;
				out += `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${turn}) scale(${scale.toFixed(2)}) translate(-12 -12)" stroke-width="${(1.35 / scale).toFixed(2)}">${inside}</g>`;
			}
		return true;
	}
	return false;
}

for (const [name, wall] of Object.entries(walls)) {
	seed = wall.seed;
	put = [];
	out = '';
	// Los grandes, por tandas, hasta que haya tantos en un fondo como en otro.
	for (let at = 0; at < Math.max(56, wall.big.length); at++) place(drawn(wall.big[at % wall.big.length]), 42 + chance() * 12, 1, 4000);
	for (let at = 0; at < 78; at++) place(drawn(wall.small[at % wall.small.length]), 20 + chance() * 6, 1, 700);
	for (let at = 0; at < 260; at++) place(`<path d="${specks[at % specks.length]}"/>`, 6 + chance() * 5, 2, 300);
	writeFileSync(`src/ui/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${out}</svg>\n`);
	console.log(name, put.length, 'dibujos');
}
