// Lo que un bot pregunta a mitad de lo que hace, y lo que se le contesta. En botzcore no son mensajes: van con lo que hizo ese turno, y
// el bot no sigue hasta que alguien le conteste. Aquí se leen como si lo fueran. La misma pieza vale para las tres apps.

type Exchange = { id: string; prompt: string | null; answer: string | null; /** Cuántas cosas se habían dicho ya al contestarla. */ after?: number };
export type Dialogue = { turn: string; closed: boolean; entries: Exchange[] };
/** Lo que cuenta botzcore de un turno: `question` es el mensaje de la persona que lo empezó. */
export type Report = { question: string; /** Por qué se quedó sin respuesta, si pasó. */ failure?: string | null; dialogue?: Dialogue };
/** Lo preguntado y contestado en cada turno, por el mensaje que lo empezó. */
export type Trail = Record<string, Dialogue>;
/** Entre qué se puede elegir, si la pregunta lo dice. */
export type Choices = { multiple: boolean; /** Cuál recomienda el bot, si alguna. */ recommended: number; options: { label: string; detail?: string }[] };
/** La pregunta que espera respuesta. */
export type Pending = { turn: string; id: string };

/** Los de un turno acabado vienen por el mensaje con que terminó; aquí, siempre por el que lo empezó. */
export function trailOf(reports: Record<string, Report> | undefined, live?: Report | null): Trail | undefined {
	const all = [...Object.values(reports ?? {}), ...(live ? [live] : [])].filter((one) => one.dialogue?.entries.length);
	return all.length ? Object.fromEntries(all.map((one) => [one.question, one.dialogue!])) : undefined;
}

/** Lo que espera una conversación, si el bot está a mitad de contestar en ella. */
export function pendingIn(talk?: { spoken: { id: string; by: string }[]; replying?: string; trail?: Trail }): Pending | undefined {
	if (!talk?.trail || talk.replying === undefined) return;
	const now = talk.trail[talk.spoken.findLast((one) => one.by === 'person')?.id ?? ''];
	const open = now && !now.closed ? now.entries.find((one) => one.prompt && one.answer === null) : undefined;
	return open && { turn: now.turn, id: open.id };
}

/** Un texto del bot sin la lista de opciones con que termina, y esas opciones. Lo que no esté entero se deja escrito tal cual. */
export function choicesIn(text: string): { text: string; choices?: Choices } {
	const source = text.replace(/\r\n?/g, '\n').trimEnd();
	const bare = source.replace(/\n?[ \t]*<!--botz:[^>\n]*-->/g, '').trim();
	const at = source.lastIndexOf('\n<!--botz:');
	if (at < 1 || source.indexOf('<!--botz:') !== at + 1) return { text: bare };
	const [tag, ...lines] = source.slice(at + 1).split('\n');
	const format = /^<!--botz:(single|multi):([0-6])-->$/.exec(tag!.trim());
	if (!format || lines.length < 2 || lines.length > 6 || lines.some((line) => !line.startsWith('- '))) return { text: bare };
	const options = lines.map((line) => {
		const [name, ...more] = line.slice(2).split(' — ');
		const detail = more.join(' — ').trim();
		return { label: name!.trim().replace(/^\*\*(.+)\*\*$/, '$1').trim(), ...(detail && { detail }) };
	});
	if (options.some((one) => !one.label) || new Set(options.map((one) => one.label.toLowerCase())).size < options.length) return { text: bare };
	return { text: source.slice(0, at).trim(), choices: { multiple: format[1] === 'multi', recommended: Number(format[2]) - 1, options } };
}

/** Varias preguntas de una vez, cada una con su nombre y entre qué se elige: así las pone botzcore, dos o tres. */
export type Step = { title: string; text: string; choices: Choices };
/** Las de un mensaje que trae varias. Si alguna no está entera no vale ninguna: se queda como texto. */
export function stepsIn(text: string): Step[] | undefined {
	const source = text.replace(/\r\n?/g, '\n').trimEnd();
	const tag = '\n<!--botz:group-->\n';
	const at = source.indexOf(tag);
	if (at < 1 || source.indexOf('<!--botz:') !== at + 1) return;
	const parts = source.slice(at + tag.length).trim().split(/\n[ \t]*\n+/);
	if (parts.length < 2 || parts.length > 3) return;
	const steps = parts.flatMap((part): Step[] => {
		const { text, choices } = choicesIn(part);
		const [title, ...more] = text.split(' — ');
		return choices && more.length && title!.trim() && !text.includes('\n') ? [{ title: title!.trim(), text: more.join(' — ').trim(), choices }] : [];
	});
	return steps.length === parts.length && new Set(steps.map((one) => one.title)).size === steps.length ? steps : undefined;
}

/** La pregunta, para decirla en una llamada: con lo que da a elegir. */
export const aloud = (text: string, choices?: Choices) => (choices ? `${text} ${new Intl.ListFormat('es', { type: 'disjunction' }).format(choices.options.map((one) => one.label))}.` : text);
/** Lo que se le dice cuando pregunta y no hay nadie delante. */
export const alone = 'Ahora mismo no hay nadie que te conteste. No preguntes más: sigue con lo que sabes y, si algo no se puede hacer sin esa respuesta, déjalo sin hacer y dilo al terminar.';

/** Cuándo se hizo: sus señas empiezan por la hora. */
const madeAt = (id: string) => (/^[\da-f]{8}-[\da-f]{4}-7/i.test(id) ? parseInt(id.slice(0, 8) + id.slice(9, 13), 16) : NaN);

/** Lo de un turno, en el orden en que se dijo: cada respuesta va donde se dio, que puede ser después de otra cosa. */
export function saidIn(dialogue: Dialogue | undefined, began: number): { id: string; by: 'bot' | 'person'; at: number; text: string; choices?: Choices }[] {
	const rows = (dialogue?.entries ?? []).flatMap((one, nth) => [
		{ order: nth * 2, id: one.id, by: one.prompt ? ('bot' as const) : ('person' as const), at: madeAt(one.id), ...(one.prompt ? choicesIn(one.prompt) : { text: one.answer ?? '' }) },
		...(one.prompt && one.answer !== null ? [{ order: (one.after ?? nth + 1) * 2 - 1, id: `${one.id}-r`, by: 'person' as const, at: NaN, text: one.answer }] : [])
	]);
	let last = began;
	return rows.sort((a, b) => a.order - b.order).map(({ order: _, ...one }) => ({ ...one, at: (last = Math.max(last, one.at || last)) }));
}
