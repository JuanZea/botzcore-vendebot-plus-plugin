import { expect, test } from 'bun:test';
import { Elsewhere, sure, pack, piece, room, Shift, TooMuch, unpack, Vault, type Kept } from '../src/crm/vault.ts';

/** Como lo guarda botzcore: con su tope de tamaño y de cantidad, y sin decir nada cuando no guarda. */
function store() {
	const has = new Map<string, string>();
	const kept: Kept = {
		get: async (name) => has.get(name),
		put: async (name, value) => void (value.length <= 16_000 && (has.has(name) || has.size < 100) && has.set(name, value)),
		drop: async (name) => void has.delete(name)
	};
	return { has, kept };
}
const noise = (many: number) => Array.from({ length: many }, () => Math.random().toString(36).slice(2)).join(' ');

test('ida y vuelta, con acentos y dibujos', async () => {
	const text = JSON.stringify({ a: 'Señora Núñez 👍🏽', b: noise(9000) });
	expect(await unpack(await pack(text))).toBe(text);
});
test('guarda en trozos que caben, y lo lee entero', async () => {
	const { has, kept } = store();
	const vault = new Vault(kept);
	expect(await vault.read()).toBeUndefined();
	const text = noise(12_000);
	expect(await vault.write(text, 0)).toBe(1);
	expect((await vault.read())!.text).toBe(text);
	for (const value of has.values()) expect(value.length).toBeLessThanOrEqual(piece);
	expect(await vault.write('otro', 1)).toBe(2);
	expect(await vault.read()).toEqual({ rev: 2, text: 'otro' });
});
test('si se corta a la mitad, sigue lo anterior', async () => {
	const { kept } = store();
	await new Vault(kept).write('lo de antes', 0);
	const broken = new Vault({ ...kept, put: async (name, value) => (name === 'crm' ? undefined : kept.put(name, value)) });
	expect(broken.write('a medias', 1)).rejects.toThrow();
	await new Promise((done) => setTimeout(done, 20));
	expect((await new Vault(kept).read())!.text).toBe('lo de antes');
});
test('lo que no cabe se dice', async () => {
	const { kept } = store();
	expect(new Vault(kept).write(noise(room / 6), 0)).rejects.toBeInstanceOf(TooMuch);
});
test('solo uno trabaja a la vez', async () => {
	const { kept } = store();
	const [one, two] = [new Shift(kept), new Shift(kept)];
	expect(await one.hold(1)).toBe(true);
	expect(await two.hold(1)).toBe(false);
	expect(await one.hold(1)).toBe(true);
	await one.leave();
	expect(await two.hold(1)).toBe(true);
	expect(await one.hold(1)).toBe(false);
});

test('que botzcore no conteste no es que no haya nada', async () => {
	const { kept } = store();
	await new Vault(kept).write('lo de siempre', 0);
	let away = 3;
	const line = sure({ ...kept, get: async (name) => (away > 0 ? (away--, undefined) : kept.get(name)), put: async (name, value) => (away > 0 ? undefined : kept.put(name, value)) }, 1);
	expect((await new Vault(line).read())!.text).toBe('lo de siempre');
	const none = sure({ ...kept, get: async () => undefined, put: async () => undefined }, 1, 3);
	expect(new Vault(none).read()).rejects.toThrow('no contestó');
	expect(await new Vault(sure(store().kept, 1)).read()).toBeUndefined();
});
test('si el navegador pasó a otro negocio, no lee lo de él ni le escribe', async () => {
	const [mine, other] = [store(), store()];
	let there = mine;
	const kept: Kept = { get: (name) => there.kept.get(name), put: (name, value) => there.kept.put(name, value), drop: (name) => there.kept.drop(name) };
	const vault = new Vault(kept, 'a');
	await vault.read();
	await vault.write('lo de a', 0);
	await new Vault(other.kept, 'b').write('lo de b', 0);
	there = other;
	expect(vault.rev()).rejects.toBeInstanceOf(Elsewhere);
	expect(vault.write('lo de a, encima', 1)).rejects.toBeInstanceOf(Elsewhere);
	expect((await new Vault(other.kept, 'b').read())!.text).toBe('lo de b');
	// Una copia de seguridad puesta en otro negocio trae el sello del suyo, y se abre igual.
	const copy = new Vault(mine.kept, 'c');
	expect((await copy.read())!.text).toBe('lo de a');
	expect(await copy.write('sigue', 1)).toBe(2);
});
