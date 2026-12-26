import { expect, test } from 'bun:test';
import { reader, written } from '../scripts/ligero.ts';

test('lo escrito se vuelve a leer igual, mida lo que mida', () => {
	const read = new Function(`return ${reader}`)() as (text: string, size: number) => Uint8Array;
	for (const size of [0, 1, 2, 3, 12, 13, 14, 255, 4096, 100_003]) {
		const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 7919 + (i >> 3)) & 255);
		const text = written(bytes);
		expect(JSON.stringify(text).length).toBe(text.length + 2);
		expect(read(text, size)).toEqual(bytes);
	}
	const full = new Uint8Array(1000).fill(255);
	expect(read(written(full), 1000)).toEqual(full);
});
