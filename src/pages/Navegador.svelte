<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { page } from '$app/state';
	import { Avatar, Blank, Button, ConfirmButton, seedOf, Segments } from '@botzcore/ui';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Restart from '@lucide/svelte/icons/list-restart';
	import { crm } from '../crm/crm.svelte';
	import { accountOf, adsites, areaOf, carriedBy, permits, webs } from '../crm/types';
	import AdsDesk from '../ui/AdsDesk.svelte';
	import Browser from '../ui/Browser.svelte';
	import Care from '../ui/Care.svelte';
	import Channels from '../ui/Channels.svelte';
	import Reach from '../ui/Reach.svelte';
	import { quick } from '../crm/quick.svelte';
	import { shell } from '../ui/shell.svelte';

	// Los canales de un bot a un lado y, al otro, la página del que se mira. Aquí entra la persona con las cuentas del negocio, y de
	// aquí sale lo que se registra en Conversaciones. La página la enseña Browser.svelte, que también va al lado del chat con el bot.
	const bot = $derived(crm.data.bots.find((one) => one.id === page.url.searchParams.get('bot')));
	const asked = $derived(page.url.searchParams.get('en'));
	/** Un administrador de anuncios. Los de marketing empiezan por ahí. */
	const site = $derived(adsites.find((one) => one.value === asked) ?? (!asked && bot && areaOf(bot) === 'marketing' && !bot.links?.length ? adsites[0] : undefined));
	/** Su propia pantalla, la de publicar y los anuncios. */
	const own = $derived(asked === 'propia');
	const paid = $derived(site && crm.adAccount(site.value));
	const web = $derived(webs.find((one) => one.channel === asked) ?? webs.find((one) => bot?.links?.some((link) => link.channel === one.channel)) ?? webs[0]);
	const link = $derived(bot?.links?.find((one) => one.channel === web.channel));

	const account = $derived(accountOf(web.channel));
	/** Sale de la cuenta en todos los bots, y borra su sesión del equipo. */
	function leave() {
		const seat = $state.snapshot(crm.seatOf(web.channel));
		const name = account;
		crm.leaveAccount(web.channel);
		if (!seat) return;
		void quick.ask(seat, 'forget').then(
			() => shell.tell(`${name} quedó desconectado en todos los bots`),
			() => shell.tell(`${name} quedó desconectado aquí, pero tu equipo no contestó: cierra también la sesión desde tu teléfono`)
		);
	}
	/** Si se está cambiando qué chats abre. */
	let editing = $state(false);
	let rest = $state(false);
	$effect(() => {
		void [bot?.id, web.channel];
		editing = rest = false;
	});
</script>

{#snippet restart()}{#if bot}<ConfirmButton size="small" icon={Restart} label="Empezar de cero" asked="¿Empezar de cero?" onconfirm={() => void crm.afresh(bot.id, web.channel).then(() => !crm.wrong && shell.tell(`${bot.name} empieza de cero. Lo de antes está en la papelera de botzcore`))} />{/if}{/snippet}

{#snippet session()}
	<section aria-label="La cuenta de {account}">
		<h2>La cuenta de {account}</h2>
		<p class="settings-description">Es la del negocio: la usan todos los bots{carriedBy[account].length > 1 ? `, en ${new Intl.ListFormat('es').format(carriedBy[account])}` : ''}.</p>
		<ConfirmButton size="small" icon={LogOut} label="Salir de {account}" asked="¿Salir en todos los bots?" onconfirm={leave} />
	</section>
{/snippet}

{#if !bot}
	<div class="none"><Blank title="Ese bot no está">{#snippet actions()}<Button label="Ver los bots" href={at(`/bots`)} />{/snippet}</Blank></div>
{:else}
	<div class="page">
		<aside>
			<header>
				<a class="tool" href={at(`/bots`)} aria-label="Volver a los bots" title="Volver a los bots"><ChevronLeft size={18} strokeWidth={1.75} /></a>
				<Avatar avatar={bot.look} seed={seedOf(bot.id)} size={32} mood={crm.doingOf(bot.id)?.mood ?? 'idle'} quiet still={bot.paused || !crm.doingOf(bot.id)} />
				<h1 class="part-title cut">Canales de {bot.name}</h1>
				<a class="tool talk" href={at(`/equipo?con=${bot.id}&ver=${bot.id}`)} aria-label="Hablar con {bot.name} al lado" title="Hablar con {bot.name} al lado"><Team size={17} strokeWidth={1.75} /></a>
			</header>
			<nav aria-label="Canales"><Channels {bot} current={own ? 'propia' : (site?.value ?? web.channel)} /></nav>

			{#if site}
				{#if paid?.inside && paid.bot === bot.id}
					<section aria-label="Qué hace en {site.name}">
						<p class="settings-description">Lo que {bot.name} hace con los anuncios. Pasar de tu tope siempre te lo pregunta.</p>
						<Segments size="small" label="Manejar anuncios" options={permits} bind:value={() => crm.can(bot.id, 'anuncios'), (to) => crm.permit(bot.id, 'anuncios', to)} />
						<ConfirmButton size="small" icon={LogOut} label="Dejar de llevarlo" asked="¿Dejar {site.name}?" onconfirm={() => crm.closeAds(site.value)} />
					</section>
				{/if}
			{:else if own}
				<section aria-label="Para qué es"><p class="settings-description">Los chats van por las cuentas del negocio. Esta pantalla es solo de {bot.name}: la usa cuando le pides publicar algo o mirar los anuncios.</p></section>
			{:else if link?.inside && link.reads}
				<section aria-label="Cómo atiende {web.name}"><Care {bot} {link} name={web.name} /></section>
				<details class="rest" bind:open={rest}>
					<summary>Más opciones<ChevronDown size={16} strokeWidth={1.75} /></summary>
					<section aria-label="Qué abre en {web.name}">
						{#if editing}<Reach {bot} {link} name={web.name} onclose={() => (editing = false)} />
						{:else}
							<h2>Qué chats lee</h2>
							<p class="settings-description">{link.reads.what === 'nuevos' ? `Lo que llega desde que lo elegiste${link.reads.chats.length ? `, y ${new Intl.ListFormat('es').format(link.reads.chats)}` : ''}. Lo de antes no lo toca.` : `Solo ${new Intl.ListFormat('es').format(link.reads.chats)}.`}</p>
							<Button size="small" look="bordered" label="Cambiar" onclick={() => (editing = true)} />
						{/if}
					</section>
					<section aria-label="{bot.name} en {web.name}">
						{@render restart()}
						<ConfirmButton size="small" icon={LogOut} label="Dejar de leerlo" asked="¿Dejar {web.name}?" onconfirm={() => crm.unlink(bot.id, web.channel)} />
					</section>
					{@render session()}
				</details>
			{:else if link?.inside}
				<section aria-label="Empezar de cero en {web.name}">
					<p class="settings-description">Si {bot.name} sigue con algo de antes, empieza de cero: para, olvida lo que se le encargó y no abre nada hasta que elijas. La sesión de {web.name} sigue abierta.</p>
					{@render restart()}
				</section>
				{@render session()}
			{/if}
		</aside>

		<div class="sheet browser">{#if site}<Browser {bot} address={site.url}><AdsDesk {bot} site={site.value} /></Browser>{:else}<Browser {bot} channel={web.channel} {own} />{/if}</div>
	</div>
{/if}

<style>
	.none {
		display: grid;
		place-items: center;
		height: 100%;
	}
	.page {
		container-type: inline-size;
		display: grid;
		grid-template-columns: 19rem minmax(0, 1fr);
		gap: 1rem;
		height: 100%;
		padding: 0.25rem 1rem 1rem 1.25rem;
	}
	aside {
		min-height: 0;
		overflow-y: auto;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 3rem;
		margin-bottom: 0.25rem;
	}
	.talk {
		margin-left: auto;
	}
	section {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-line);

		& > ul {
			width: 100%;
		}
	}
	h2 {
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.rest {
		margin-top: 1rem;
		border-top: 1px solid var(--color-line);

		& > section:first-of-type {
			margin-top: 0;
			padding-top: 0.25rem;
			border-top: 0;
		}
		& :global(svg) {
			transition: rotate 220ms var(--ease-fluid);
		}
		&[open] > summary > :global(svg) {
			rotate: 180deg;
		}
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 2.75rem;
		border-radius: var(--round-sm);
		font-size: 0.875rem;
		font-weight: 500;
		list-style: none;
		cursor: pointer;

		&::-webkit-details-marker {
			display: none;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}

	.browser {
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}
	@media (width < 52rem) {
		.page {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: max-content max-content;
			height: auto;
			min-height: 100%;
			padding: 0.25rem 1rem 1rem;
		}
		aside {
			overflow: visible;
		}
		.browser {
			height: 36rem;
		}
	}
	@media (width < 48rem) {
		.page {
			padding-top: calc(env(safe-area-inset-top) + 0.375rem);
			overflow-y: auto;
			height: 100%;
		}
	}
</style>
