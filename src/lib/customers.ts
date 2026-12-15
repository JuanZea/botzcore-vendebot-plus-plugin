import type { Bot, Talk } from '../kit.ts';
import { teamed } from './said.ts';

type Via = NonNullable<Talk['via']>;
type Line = Via['thread'][number];
type Conversation = { talk: Talk & { via: Via }; bot: Bot; firstAt: number; last: Line; received: number; sent: number; pending: boolean; waiting: boolean };
export type Customer = { key: string; via: Via; last: Line; firstAt: number; conversations: Conversation[]; bots: Bot[]; received: number; sent: number | undefined; pending: boolean; waiting: boolean };

export function customersOf(talks: Talk[], bots: Bot[]): Customer[] {
	const known = new Map(bots.map((bot) => [bot.id, bot]));
	const groups = new Map<string, Conversation[]>();
	for (const talk of talks) {
		const { via } = talk;
		const bot = known.get(talk.bot);
		if (!via || !bot) continue;
		const received = via.thread.filter((line) => line.from === 'customer' && !teamed(line.text));
		const last = received.at(-1);
		if (!last) continue;
		// El canal da el identificador si lo conoce. En su ausencia, el propio canal usa el nombre del chat.
		const key = JSON.stringify([via.plugin, via.handle ? 'handle' : 'name', via.handle || via.name]);
		const sent = via.thread.filter((line) => line.from !== 'customer');
		const pending = Boolean(via.suggested);
		const waiting = via.outgoingKnown !== false && !sent.some((line) => line.at >= last.at);
		const conversation = { talk: { ...talk, via }, bot, firstAt: received[0].at, last, received: received.length, sent: sent.length, pending, waiting };
		const group = groups.get(key);
		if (group) group.push(conversation);
		else groups.set(key, [conversation]);
	}
	return Array.from(groups, ([key, conversations]) => {
		conversations.sort((a, b) => b.last.at - a.last.at || b.talk.created - a.talk.created);
		const latest = conversations[0];
		const via = { ...latest.talk.via, photo: conversations.find(({ talk }) => talk.via.photo)?.talk.via.photo };
		return {
			key, via, last: latest.last, conversations,
			firstAt: conversations.reduce((first, item) => Math.min(first, item.firstAt), latest.firstAt),
			bots: [...new Map(conversations.map(({ bot }) => [bot.id, bot])).values()],
			received: conversations.reduce((sum, item) => sum + item.received, 0),
			sent: conversations.every(({ talk }) => talk.via.outgoingKnown !== false) ? conversations.reduce((sum, item) => sum + item.sent, 0) : undefined,
			pending: conversations.some((item) => item.pending),
			waiting: latest.waiting
		};
	}).sort((a, b) => b.last.at - a.last.at);
}

const searchable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

export function matchesCustomer(customer: Customer, query: string): boolean {
	const words = searchable(query).trim().split(/\s+/).filter(Boolean);
	if (!words.length) return true;
	const { via, bots, conversations } = customer;
	const fields = [via.label, via.handle ?? '', ...conversations.map(({ talk }) => talk.via.name), ...bots.map(({ name }) => name)].map(searchable);
	return words.every((word) => fields.some((field) => field.includes(word)));
}
