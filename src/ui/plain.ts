/** Como se compara al buscar: sin tildes ni mayúsculas. */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Un texto en trozos, con los que coinciden con lo que se busca señalados. Cada letra sin su tilde sigue siendo una. */
export function marked(text: string, asked: string): { text: string; hit: boolean }[] {
	const wanted = plain(asked);
	if (!wanted) return [{ text, hit: false }];
	const letters = [...text.normalize('NFC')];
	const bare = letters.map((one) => [...one.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()][0] ?? ' ');
	const wantedLetters = [...wanted];
	const out: { text: string; hit: boolean }[] = [];
	let from = 0;
	for (let at = 0; at <= letters.length - wantedLetters.length; ) {
		if (!wantedLetters.every((one, i) => bare[at + i] === one)) {
			at++;
			continue;
		}
		if (at > from) out.push({ text: letters.slice(from, at).join(''), hit: false });
		out.push({ text: letters.slice(at, at + wantedLetters.length).join(''), hit: true });
		from = at += wantedLetters.length;
	}
	if (from < letters.length) out.push({ text: letters.slice(from).join(''), hit: false });
	return out;
}
