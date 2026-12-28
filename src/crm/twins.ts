import { isNumber } from './skim';
import { plain } from '../ui/plain';
import type { Contact, Data, Said, Talk } from './types';

// La misma persona, dos veces. WhatsApp enseña a quien escribe por su número hasta que carga su nombre, o hasta que se le guarda en la
// agenda: el mismo chat cambia entonces de nombre. Un mensaje solo está en un chat, y su seña es única: si dos conversaciones tienen el
// mismo, son la misma.

const digits = (text: string) => text.replace(/\D/g, '').slice(-10);

/** Si pueden ser la misma, por lo que se sabe de cada una: de una solo se sabe el número, o es el mismo. Con dos números distintos, nunca. */
export function mayBe(a: Contact, b: Contact): boolean {
	if (a.id === b.id || a.channel !== b.channel) return false;
	const [one, other] = [digits(a.phone), digits(b.phone)];
	if (one && other) return one === other;
	return isNumber(a.name) !== isNumber(b.name) || !!one !== !!other;
}

/** Quién es ese chat, si ya se le tenía con otro nombre: por los mensajes que hay en él. */
export function knownBy(data: Data, one: Pick<Contact, 'name' | 'phone' | 'channel'>, ids: Set<string>): Contact | undefined {
	if (!ids.size) return;
	const its = { id: '', company: '', email: '', since: 0, ...one };
	return data.contacts.find((who) => mayBe(who, its) && data.talks.find((talk) => talk.contact === who.id)?.said.some((it) => it.wa && ids.has(it.wa)));
}

/** Las que están repetidas: [la que se va, la que se queda]. Se queda la que llegó primero. */
export function twins(data: Data): [string, string][] {
	const out: [string, string][] = [];
	const who = new Map(data.contacts.map((one) => [one.id, one]));
	const seen = new Map<string, string>();
	const gone = new Set<string>();
	for (const talk of data.talks) {
		const its = who.get(talk.contact);
		if (!its) continue;
		for (const { wa } of talk.said) {
			if (!wa) continue;
			const key = `${its.channel}|${wa}`;
			const other = who.get(seen.get(key) ?? '');
			if (!other) seen.set(key, its.id);
			else if (mayBe(other, its) && !gone.has(other.id)) {
				const [stays, goes] = other.since <= its.since ? [other, its] : [its, other];
				gone.add(goes.id);
				out.push([goes.id, stays.id]);
				break;
			}
		}
	}
	return out;
}

/** Junta dos en una: sus mensajes, y todo lo que cuelga de ellas. */
export function join(data: Data, goes: string, stays: string): void {
	const from = data.contacts.find((one) => one.id === goes);
	const to = data.contacts.find((one) => one.id === stays);
	if (!from || !to || from === to) return;
	const names = [from.name, to.name];
	to.phone ||= from.phone || (names.find(isNumber) ?? '');
	if (isNumber(to.name) && !isNumber(from.name)) to.name = from.name;
	for (const key of ['company', 'email'] as const) to[key] ||= from[key];
	for (const key of ['campaign', 'ad', 'post', 'mood'] as const) if (to[key] === undefined && from[key] !== undefined) Object.assign(to, { [key]: from[key] });
	to.since = Math.min(to.since, from.since);

	const [old, talk] = [goes, stays].map((id) => data.talks.find((one) => one.contact === id));
	if (old && talk) mix(old, talk);
	else if (old) old.contact = stays;
	if (old && talk) data.talks = data.talks.filter((one) => one !== old);

	const move = (one: { contact?: string }) => void (one.contact === goes && (one.contact = stays));
	for (const all of [data.deals, data.orders, data.jobs, data.proposals, data.chores] as { contact?: string }[][]) all?.forEach(move);
	for (const one of data.chores ?? []) if ('contacts' in one) one.contacts = [...new Set(one.contacts.map((id) => (id === goes ? stays : id)))];
	for (const room of data.rooms ?? []) {
		if (!room.said.some((line) => line.about?.contact === goes)) continue;
		// También cambia el historial guardado, aunque no haya más mensajes.
		room.said = room.said.map((line) => line.about?.contact === goes ? { ...line, about: { ...line.about, contact: stays } } : line);
	}
	// Los que un bot puede leer o contestar se eligen por su nombre: con cualquiera de los dos, es él.
	for (const bot of data.bots)
		for (const link of bot.links ?? []) {
			if (link.channel !== to.channel) continue;
			for (const list of [link.only, link.reads?.chats]) {
				const has = (name: string) => !!list?.some((one) => plain(one) === plain(name));
				if (list && names.some(has)) for (const name of names) if (!has(name)) list.push(name);
			}
		}
	data.contacts = data.contacts.filter((one) => one.id !== goes);
}

function mix(old: Talk, talk: Talk): void {
	const all = new Map<string, Said>();
	// Lo que solo se vio en la lista sobra si ya está el mensaje entero.
	const real = [...talk.said, ...old.said].filter((one) => !one.glimpse);
	for (const one of real.length ? real : talk.said) {
		const key = one.wa ?? one.id;
		const had = all.get(key);
		all.set(key, had ? { ...one, ...had } : one);
	}
	talk.said = [...all.values()].sort((a, b) => a.at - b.at);
	// Lo que no se ha leído en ninguna de las dos, y no más de lo que hay.
	talk.unread = talk.said.at(-1)?.by === 'cliente' ? Math.min(talk.unread, old.unread) : 0;
	talk.favorite = talk.favorite || old.favorite || undefined;
	talk.marked = talk.marked || old.marked || undefined;
	if (talk.who === 'yo') talk.who = old.who;
	talk.via ??= old.via;
	talk.older = talk.older && old.older;
	talk.touched = Date.now();
}
