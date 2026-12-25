import { mentionPartsOf } from '@botzcore/ui';
import { crm } from '../crm/crm.svelte';
import { bare, clock, gistOf } from '../crm/gist';
import type { Line, Room } from '../crm/types';

/** Cómo se llama una conversación del equipo: el grupo, por su nombre; la de un bot, por el de él. */
export const titleOf = (room: Room) => room.name ?? crm.nameOf(room.id);
/** Lo dicho, solo con palabras: a quien se nombra, con su @ y el nombre que tiene ahora. */
export const simple = (text: string) => mentionPartsOf(text).map((one) => (one.mention ? `@${crm.bot(one.mention.ref)?.name ?? one.mention.name}` : one.text)).join('');
/** Un mensaje del equipo en una línea. */
export const lineOf = (one: Line) => (one.call ? `Llamada de ${clock(one.call)}` : bare(simple(one.text)).replace(/\s+/g, ' ') || (one.media?.length ? gistOf(one) : '') || (one.about ? `Sobre ${one.about.name}` : ''));
