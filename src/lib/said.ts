// Lo que un bot contesta a un cliente por un canal lleva varias cosas en un solo texto, como Vendebot se lo pide (su
// repositorio: src/plugins/selling.ts): mensajes aparte, separados por una línea «---»; fotos, cada una en su línea como
// una imagen de Markdown; y líneas para su persona, que empiezan por «@equipo:» y al cliente no le llegan. Aquí se
// parte para enseñarlo como le llegará: cada mensaje, cada foto, y aparte lo que es solo para quien lo lee aquí.

/** Un trozo de lo dicho: un mensaje, una foto, o un aviso para su persona. */
export type Piece = { kind: 'text'; text: string } | { kind: 'image'; url: string; alt: string } | { kind: 'photo'; name: string } | { kind: 'note'; text: string };

const photo = /^!\[([^\]\n]*)\]\((https:\/\/[^)\s]+)\)$/;
/** La foto de un producto que está en el equipo y no en la web, por su nombre: `![nombre del producto](foto)`. */
const kept = /^!\[([^\]\n]+)\]\(foto\)$/i;
const note = /^@equipo\s*:\s*(.*)$/i;
const rule = /^\s*-{3,}\s*$/;

/** Lo que un bot marca con dos asteriscos, como lo verá el cliente: con uno, que es como se escribe ahí. */
const worded = (said: string) =>
	said
		.replace(/[*]{2}([^*]+)[*]{2}/g, '*$1*')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

/** Lo dicho, partido en lo que es cada cosa, en su orden. */
export function pieces(said: string): Piece[] {
	const all: Piece[] = [];
	let lines: string[] = [];
	const closed = () => {
		const text = worded(lines.join('\n'));
		if (text) all.push({ kind: 'text', text });
		lines = [];
	};
	for (const line of said.replace(/\r/g, '').split('\n')) {
		const told = note.exec(line.trim());
		const shot = photo.exec(line.trim());
		const own = kept.exec(line.trim());
		if (own) {
			closed();
			all.push({ kind: 'photo', name: own[1].trim() });
		} else if (told) {
			closed();
			if (told[1].trim()) all.push({ kind: 'note', text: told[1].trim() });
		} else if (shot) {
			closed();
			all.push({ kind: 'image', url: shot[2], alt: shot[1].trim() });
		} else if (rule.test(line)) closed();
		else lines.push(line);
	}
	closed();
	return all;
}

/** Un dato de lo que un bot le deja dicho a su equipo: con su nombre («Cliente», «Total»), o suelto. */
export type Row = { label?: string; text: string };

/**
 * Lo que un bot le deja dicho a su equipo en una línea, partido para leerlo: de qué va, y cada dato en su línea. El bot
 * lo escribe en campos separados por « | » («Pedido nuevo | Producto: … | Total: …»), como Vendebot le pide; lo que
 * venga de corrido se parte por sus frases. Lo mismo que hace el canal al mandárselo a su equipo (en el plugin de
 * WhatsApp, src/parts.ts).
 */
export function noted(note: string): { title: string; rows: Row[] } {
	const piped = note
		.split(/\s+\|\s+/)
		.map((one) => one.trim())
		.filter(Boolean);
	const chunks =
		piped.length > 1
			? piped
			: note
					.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)
					.map((one) => one.trim().replace(/\.$/, ''))
					.filter(Boolean);
	const row = (chunk: string): Row => {
		const named = /^([^:¿?]{2,28}):\s+([\s\S]+)$/.exec(chunk);
		return named ? { label: named[1].trim(), text: named[2].trim() } : { text: chunk };
	};
	const [first, ...rest] = chunks.map(row);
	if (!first) return { title: '', rows: [] };
	return first.label ? { title: first.label, rows: [{ text: first.text }, ...rest] } : { title: first.text, rows: rest };
}

/**
 * Lo que el equipo contestó a algo que el bot no supo y le preguntó, como el canal se lo dice al bot en la conversación
 * del cliente (el plugin de WhatsApp: «[Tu equipo responde a lo que le preguntaste («…»): «…». …]»): la pregunta y la
 * respuesta. Nada, donde lo dicho no es eso: es del cliente.
 */
export function teamed(text: string): { asked: string; answer: string; id?: string } | undefined {
	const found = /^(?:\[Pendiente ([\w.-]+)\]\s*)?\[Tu equipo responde a lo que le preguntaste \(«([\s\S]*?)»\): «([\s\S]*)»\. Con eso/.exec(text.trim());
	return found ? { asked: found[2], answer: found[3], id: found[1] } : undefined;
}

/** Lo mismo, en una línea, para un resumen: las fotos, dichas; los avisos para su persona, fuera. */
export const brief = (said: string) =>
	pieces(said)
		.filter((piece) => piece.kind !== 'note')
		.map((piece) => (piece.kind === 'image' || piece.kind === 'photo' ? 'Foto' : piece.kind === 'text' ? piece.text.replace(/\s+/g, ' ') : ''))
		.join(' · ');
