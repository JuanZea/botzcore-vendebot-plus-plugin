<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { ago, Blank, SearchField, type Mood } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import Heart from '@lucide/svelte/icons/heart';
	import { page } from '$app/state';
	import { crm } from '../crm/crm.svelte';
	import type { Contact, Talk } from '../crm/types';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Chat from '../ui/Chat.svelte';
	import Face from '../ui/Face.svelte';
	import InkRim from '../ui/InkRim.svelte';
	import Options from '../ui/Options.svelte';
	import Skipped from '../ui/Skipped.svelte';
	import Gist from '../ui/Gist.svelte';
	import { wordsOf } from '../crm/gist';
	import { near } from '../ui/near';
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
		{ value: 'favoritas', label: 'Favoritos', has: (one: Talk) => !!one.favorite, none: 'Sin favoritos' }
	];
	/** En qué anda un bot en un chat, dicho en su fila. */
	const gerund: Partial<Record<Mood, string>> = { searching: 'leyendo', thinking: 'pensando', talking: 'respondiendo' };
	let which = $state('todas');
	const kind = $derived(kinds.find((one) => one.value === which)!);
	let asked = $state('');

	const listed = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		return crm.talks.filter((talk) => {
			if (!kind.has(talk)) return false;
			if (!words.length) return true;
			const who = crm.contact(talk.contact);
			const said = plain(`${who?.name} ${who?.company} ${who?.channel} ${talk.said.map(wordsOf).join(' ')}`);
			return words.every((word) => said.includes(word));
		});
	});

	/** Cuántas se pintan: las demás, al ir llegando a ellas. */
	let shown = $state(30);
	let width = $state(0);
	const both = $derived(width >= 704);
	const con = $derived(page.url.searchParams.get('con'));
	const chosen = $derived(crm.contact(con));
	// Con sitio para las dos, al llegar se abre la última que se movió; cerrada (`con` vacío), ninguna.
	const open = $derived(chosen ?? (both && con === null ? crm.contact(crm.talks[0]?.contact) : undefined));

	// El clic derecho en la lista: las opciones de la conversación sobre la que se hizo.
	let over = $state<Contact>();
	const point = (event: Event) => (over = crm.contact((event.target as Element).closest<HTMLElement>('[data-talk]')?.dataset.talk));
</script>

<div class="inbox" bind:clientWidth={width}>
	{#if !crm.talks.length && !chosen}
		<div class="nothing first">
			<Blank title="Aún no hay conversaciones">Lo que te escriban tus clientes aparecerá aquí. También puedes empezar tú, desde la ficha de un contacto.</Blank>
			<Skipped />
		</div>
	{:else}
		<div class="sheet window">
			<div class={['list', { away: !both && open && !shell.phone.current }]} inert={!both && !!open}>
				<header>
					<h1 class="page-title">Conversaciones</h1>
					<SearchField bind:value={asked} label="Buscar conversaciones" placeholder="Buscar un chat o un mensaje" />
					<div class="kinds" role="group" aria-label="Cuáles se ven">
						{#each kinds as one (one.value)}
							{@const many = one.value === 'todas' ? 0 : crm.talks.filter(one.has).length}
							<button type="button" class="chip" aria-pressed={which === one.value} onclick={() => (which = one.value)}>{one.label}{#if many}<span class="figures">{many}</span>{/if}</button>
						{/each}
					</div>
				</header>
				<Skipped />
				<Options label="Opciones del chat" groups={over ? optionsOf(over, over === open) : []} onact={(value) => over && act(value, over, over === open)}>
					{#snippet area(props)}
						<ul {...props} oncontextmenucapture={point} onpointerdowncapture={point}>
							{#each listed.slice(0, shown) as talk (talk.contact)}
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
													{#if last && last.by !== 'cliente'}<span class="tick"><Check size={15} strokeWidth={2} /></span>{/if}
													<span class="last cut">{last ? (last.by === 'cliente' ? '' : `${crm.nameOf(last.by)}: `) : 'Sin mensajes'}{#if last}<Gist one={last} />{/if}</span>
													{#if talk.favorite}<span class="tick" title="En favoritos"><Heart size={13} strokeWidth={2} /></span>{/if}
													{/if}
													{#if !busy}<span class={['answers', { off: crm.bot(talk.who)?.paused, yours: crm.waits(talk) }]} title={crm.waits(talk) ? 'Te espera a ti' : talk.who === 'yo' ? 'Contestas tú' : crm.bot(talk.who)?.paused ? `Lo lleva ${crm.nameOf(talk.who)}, que está en pausa` : `Contesta ${crm.nameOf(talk.who)}`}><Face who={talk.who} size={18} />{#if crm.waits(talk)}Te espera{:else}<span class="by">{talk.who === 'yo' ? 'Tú' : crm.nameOf(talk.who)}</span>{/if}</span>{/if}
													{#if unread}<span class={['many figures', { dot: !talk.unread }]} title="Sin leer">{talk.unread || ''}</span>{/if}
												</span>
											</span>
										</a>
										{#if busy}<InkRim bot={busy.id} mood={busy.mood} />{/if}
									</li>
								{/if}
							{:else}
								<li><Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : kind.none}>{asked.trim() ? 'Busca por nombre, empresa o algo que se haya dicho.' : which === 'favoritas' ? 'Añádelos desde las opciones de cada chat.' : 'Tus bots llevan el resto.'}</Blank></li>
							{/each}
							{#if shown < listed.length}{#key shown}<li {@attach near(() => (shown += 40))}></li>{/key}{/if}
						</ul>
					{/snippet}
				</Options>
			</div>
			{#if open}
				<div class="open" transition:slide={shell.phone.current}>{#key open.id}<Chat contact={open} />{/key}</div>
			{:else if both}
				<div class="open nothing"><Blank title="Elige una conversación">O empieza una desde la ficha de un contacto.</Blank></div>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* Lo que falta y lo que se dejó sin abrir, juntos y en el centro. */
	.first {
		align-content: center;
		gap: 1.5rem;

		& :global(.skipped) {
			width: min(34rem, 100% - 2rem);
			border: 0;
			border-radius: 0.75rem;
			background-color: var(--color-card);
		}
	}
</style>
