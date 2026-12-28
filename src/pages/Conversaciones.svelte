<script lang="ts">
	import Ticks from '../ui/Ticks.svelte';
	import { untrack } from 'svelte';
	import { at } from '../shell/route.svelte';
	import { ago, Blank, SearchField, type Mood } from '@botzcore/ui';
	import Heart from '@lucide/svelte/icons/heart';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { crm } from '../crm/crm.svelte';
	import type { Contact, Talk } from '../crm/types';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Chat from '../ui/Chat.svelte';
	import Face from '../ui/Face.svelte';
	import InkRim from '../ui/InkRim.svelte';
	import Options from '../ui/Options.svelte';
	import Unopened from '../ui/Unopened.svelte';
	import Gist from '../ui/Gist.svelte';
	import { wordsOf } from '../crm/gist';
	import { firstOf } from '../crm/said';
	import { firstPage, near } from '../ui/near';
	import { plain } from '../ui/plain';
	import { shell } from '../ui/shell.svelte';
	import { slide } from '../ui/slide';
	import { act, optionsOf } from '../ui/talking';

	// Las conversaciones de los clientes, por la que se movió la última, y la que está abierta, dispuestas como en
	// WhatsApp. Donde no caben las dos cosas, primero la lista y luego la conversación.
	const kinds = [
		{ value: 'todas', label: 'Todas', has: () => true, none: '' },
		{ value: 'nuevas', label: 'No leídas', has: (one: Talk) => !!one.unread || !!one.marked, none: 'Todo leído' },
		{ value: 'esperan', label: 'Te esperan', has: (one: Talk) => crm.waits(one), none: 'Nadie te espera' },
		{ value: 'favoritas', label: 'Favoritos', has: (one: Talk) => !!one.favorite, none: 'Sin favoritos' },
		{ value: 'grupos', label: 'Grupos', has: (one: Talk) => !!crm.contact(one.contact)?.group, none: 'Sin grupos' }
	];
	/** En qué anda un bot en un chat, dicho en su fila. */
	const gerund: Partial<Record<Mood, string>> = { searching: 'leyendo', thinking: 'pensando', talking: 'respondiendo' };
	let which = $state('todas');
	const kind = $derived(kinds.find((one) => one.value === which)!);
	let asked = $state('');

	/** Solo se lee el historial al buscar. Si llega un mensaje, se vuelve a leer únicamente su chat. */
	const chats = $derived(crm.data.talks.map((talk) => {
		const text = $derived.by(() => {
			const who = crm.contact(talk.contact);
			return plain(`${who?.name} ${who?.company} ${who?.channel} ${talk.said.map(wordsOf).join(' ')}`);
		});
		return { talk, get at() { return talk.said.at(-1)?.at ?? 0; }, text: () => text };
	}));
	/** Quien escribió y aún no se ha abierto: va entre las demás, donde le toca por la hora. */
	const ordered = $derived([
		...chats,
		...crm.unopened.map((one) => ({ one, at: one.at!, text: () => plain(`${one.name} ${one.channel} ${one.said ?? ''}`) }))
	].sort((a, b) => b.at - a.at));
	const rows = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		if (which === 'todas' && !words.length) return ordered;
		return ordered.filter((row) => {
			const matches = 'talk' in row ? kind.has(row.talk) : which === 'todas' || (which === 'nuevas' && row.one.unread);
			if (!matches) return false;
			if (!words.length) return true;
			const text = row.text();
			return words.every((word) => text.includes(word));
		});
	});

	/** Cuántas se pintan: las demás, al ir llegando a ellas. */
	let shown = $state(firstPage(68));
	let width = $state(0);
	const both = $derived(width >= 704);
	const con = $derived(page.url.searchParams.get('con'));
	/** Si se entró directo a un chat en el teléfono: la lista queda tapada, y basta con el principio hasta que se vuelva a ella. */
	let direct = $state(!!shell.phone.current && page.url.searchParams.has('con'));
	$effect(() => {
		if (!con || !shell.phone.current) direct = false;
	});
	const chosen = $derived(crm.contact(con));
	const sin = $derived(page.url.searchParams.get('sin'));
	const met = (one: (typeof crm.unopened)[number]) => void goto(`/conversaciones?con=${crm.startWith(one)}`, { reset: false });
	const late = $derived(sin ? crm.unopened.find((one) => one.id === sin) : undefined);
	// Quien escribió ya es un chat en cuanto se abre. Si resulta ser un grupo, se dice.
	let last: { name: string; channel: string } | undefined;
	$effect(() => {
		if (chosen) return void (last = { name: chosen.name, channel: chosen.channel });
		if (late && !late.group) return untrack(() => met(late));
		const group = con && last && crm.unopened.find((one) => one.group && one.channel === last!.channel && one.name === last!.name);
		if (group) void goto(`/conversaciones?sin=${group.id}`, { reset: false });
	});
	// Con sitio para las dos, al llegar se abre la última que se movió; cerrada (`con` vacío), ninguna.
	const open = $derived(late ? undefined : chosen ?? (both && con === null && !sin ? crm.contact(crm.talks[0]?.contact) : undefined));
	/** Mientras se va, lo de antes: a lo que se desliza hacia fuera aún le preguntan por ello. */
	let [wasOpen, wasLate]: [typeof open, typeof late] = [undefined, undefined];
	const kept = $derived((wasOpen = open ?? wasOpen));
	const keptLate = $derived((wasLate = late ?? wasLate));

	// El clic derecho en la lista: las opciones de la conversación sobre la que se hizo.
	let over = $state<Contact>();
	const point = (event: Event) => (over = crm.contact((event.target as Element).closest<HTMLElement>('[data-talk]')?.dataset.talk));
</script>

<div class="inbox" bind:clientWidth={width}>
	{#if !crm.talks.length && !crm.unopened.length && !chosen}
		<div class="nothing first">
			<Blank title="Aún no hay conversaciones">Lo que te escriban tus clientes aparecerá aquí. También puedes empezar tú, desde la ficha de un contacto.</Blank>
		</div>
	{:else}
		<div class="sheet window">
			<div class={['list', { away: !both && (open || late) && !shell.phone.current }]} inert={!both && !!(open || late)}>
				<header>
					<h1 class="page-title">Conversaciones</h1>
					<SearchField bind:value={asked} label="Buscar conversaciones" placeholder="Buscar un chat o un mensaje" />
					<div class="kinds" role="group" aria-label="Cuáles se ven">
						{#each kinds.filter((it) => it.value !== 'grupos' || which === 'grupos' || crm.data.contacts.some((who) => who.group)) as one (one.value)}
							{@const many = one.value === 'todas' || one.value === 'grupos' ? 0 : crm.talks.filter(one.has).length + (one.value === 'nuevas' ? crm.unopened.filter((it) => it.unread).length : 0)}
							<button type="button" class="chip" aria-pressed={which === one.value} onclick={() => (which = one.value)}>{one.label}{#if many}<span class="figures">{many}</span>{/if}</button>
						{/each}
					</div>
				</header>
				<Options label="Opciones del chat" groups={over ? optionsOf(over, over === open) : []} onact={(value) => over && act(value, over, over === open)}>
					{#snippet area(props)}
						<ul {...props} oncontextmenucapture={point} onpointerdowncapture={point}>
							{#each rows.slice(0, direct ? 10 : shown) as row ('talk' in row ? row.talk.contact : row.one.id)}
								{#if 'one' in row}
									{@const one = row.one}
									<li>
										<a href={at(`/conversaciones?sin=${one.id}`)} class={{ current: late?.id === one.id, unread: one.unread }} aria-current={late?.id === one.id ? 'true' : undefined} onclick={(event) => !one.group && !event.ctrlKey && !event.metaKey && (event.preventDefault(), event.stopPropagation(), met(one))}>
											<span class="who"><Face who="cliente" name={one.name} size={48} /><span class="from"><ChannelMark channel={one.channel} size={18} /></span></span>
											<span class="what">
												<span class="top"><span class="name cut">{one.name}</span><time datetime={new Date(one.at!).toISOString()}>{ago(one.at!, Date.now()).replace('hace ', '')}</time></span>
												<span class="under"><span class="last cut">{one.said ?? 'Mensaje nuevo'}</span>{#if one.unread}<span class="many figures" title="Sin leer">{one.unread}</span>{/if}</span>
											</span>
										</a>
									</li>
								{:else}
								{@const talk = row.talk}
								{@const who = crm.contact(talk.contact)}
								{@const last = talk.said.at(-1)}
								{@const unread = talk.unread || talk.marked}
								{@const busy = crm.busyWith(talk.contact)}
								{#if who}
									<li data-talk={who.id}>
										<a href={at(`/conversaciones?con=${who.id}`)} class={{ current: open === who, unread }} aria-current={open === who ? 'true' : undefined}>
											<span class="who"><Face who="cliente" of={who.id} name={who.name} size={48} /><span class="from"><ChannelMark channel={who.channel} size={18} /></span></span>
											<span class="what">
												<span class="top"><span class="name cut">{who.name}</span>{#if last}<time datetime={new Date(last.at).toISOString()}>{ago(last.at, Date.now()).replace('hace ', '')}</time>{/if}</span>
												<span class="under">
													{#if busy}
														<span class="now" role="status"><Face who={busy.id} size={20} live /><span class="cut">{busy.name} está {gerund[busy.mood] ?? 'en ello'}…</span></span>
													{:else}
													{#if last && last.by !== 'cliente' && !last.state}<span class="tick"><Ticks one={last} /></span>{/if}
													<span class="last cut">{last ? (last.by === 'cliente' ? (last.from ? `${firstOf(last.from)}: ` : '') : `${crm.nameOf(last.by)}: `) : 'Sin mensajes'}{#if last}<Gist one={last} />{/if}</span>
													{#if talk.favorite}<span class="tick" title="En favoritos"><Heart size={13} strokeWidth={2} /></span>{/if}
													{/if}
													{#if !busy && !who.group}<span class={['answers', { off: crm.bot(talk.who)?.paused, yours: crm.waits(talk) }]} title={crm.waits(talk) ? 'Te espera a ti' : talk.who === 'yo' ? 'Contestas tú' : crm.bot(talk.who)?.paused ? `Lo lleva ${crm.nameOf(talk.who)}, que está en pausa` : `Contesta ${crm.nameOf(talk.who)}`}><Face who={talk.who} size={18} />{#if crm.waits(talk)}Te espera{:else}<span class="by">{talk.who === 'yo' ? 'Tú' : crm.nameOf(talk.who)}</span>{/if}</span>{/if}
													{#if unread}<span class={['many figures', { dot: !talk.unread }]} title="Sin leer">{talk.unread || ''}</span>{/if}
												</span>
											</span>
										</a>
										{#if busy}<InkRim now={busy && { bot: busy.id, mood: busy.mood }} />{/if}
									</li>
								{/if}
								{/if}
							{:else}
								<li><Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : kind.none}>{asked.trim() ? 'Busca por nombre, empresa o algo que se haya dicho.' : which === 'favoritas' ? 'Añádelos desde las opciones de cada chat.' : which === 'grupos' ? 'Abre un grupo en la lista para traerlo.' : 'Tus bots llevan el resto.'}</Blank></li>
							{/each}
							{#if !direct && shown < rows.length}{#key shown}<li {@attach near(() => (shown += 16), 400)}></li>{/key}{/if}
						</ul>
					{/snippet}
				</Options>
			</div>
			{#if late?.group}
				<div class="open" transition:slide={shell.phone.current}><Unopened one={keptLate!} /></div>
			{:else if open}
				<div class="open" transition:slide={shell.phone.current}>{#key kept!.id}<Chat contact={kept!} />{/key}</div>
			{:else if both}
				<div class="open nothing"><Blank title="Elige una conversación">O empieza una desde la ficha de un contacto.</Blank></div>
			{/if}
		</div>
	{/if}
</div>

