<script lang="ts">
	import { ago, Button, Select, TextField } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { tick } from 'svelte';
	import { slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { trades } from '../crm/kinds';
	import type { Fact } from '../crm/types';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import Proposal from '../ui/Proposal.svelte';

	// Lo que un bot tiene que saber del negocio para no inventarse nada. Se guarda según se escribe.
	const it = $derived(crm.data.business);
	const waiting = $derived(crm.data.proposals.filter((one) => one.does === 'negocio'));
	const web = $derived.by(() => {
		const said = it?.web.trim();
		if (!said) return;
		try {
			const url = new URL(/^https?:\/\//.test(said) ? said : `https://${said}`);
			return url.hostname.includes('.') ? url.href : undefined;
		} catch {
			return undefined;
		}
	});
	const missing = $derived(crm.trade.asked.filter((idea) => !it?.facts.some((one) => one.title.trim().toLowerCase() === idea.toLowerCase())));
	let list = $state<HTMLElement>();
	async function add(title = '') {
		crm.data.business?.facts.push({ id: crypto.randomUUID(), title, text: '' });
		await tick();
		const last = list?.lastElementChild;
		last?.querySelector<HTMLElement>(title ? 'textarea' : 'input')?.focus();
	}
	const mine = (one: Fact) => (one.changed = { by: 'yo', at: Date.now() });
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead deed="negocio" />
		{#if it}
			{#if waiting.length}
				<ul class="waiting">{#each waiting as proposal (proposal.id)}<li out:slide={eased(260)}><Proposal {proposal} /></li>{/each}</ul>
			{/if}
			<div class="sides">
				<section class="sheet own">
					<h2 class="part-title">El negocio</h2>
					<div class="fields">
						<TextField label="Tipo de negocio" group hint={crm.trade.said}><Select bind:value={() => crm.trade.value, (kind) => (it.kind = kind)} options={trades.map((one) => ({ value: one.value, label: one.name }))} label="Tipo de negocio" /></TextField>
						{#if crm.trade.value === 'citas'}<TextField label="Quiénes atienden" hint="Separados por comas. Cada cita es de uno, y no se le cruzan."><input class="settings-input" value={it.staff?.join(', ') ?? ''} maxlength="300" autocomplete="off" placeholder="Leo, Samuel" onchange={(event) => (it.staff = event.currentTarget.value.split(',').map((one) => one.trim()).filter(Boolean))} /></TextField>{/if}
						<TextField label="Qué hacen"><textarea class="settings-input" rows="3" maxlength="1200" bind:value={it.about} placeholder="Qué venden, a quién y qué los distingue"></textarea></TextField>
						<TextField label="Página web" group>
							<div class="web">
								<input class="settings-input" type="url" aria-label="Página web" bind:value={it.web} maxlength="200" placeholder="minegocio.com" />
								{#if web}<a class="tool" href={web} target="_blank" rel="noreferrer" aria-label="Abrir la página web" title="Abrir la página web"><ExternalLink size={16} strokeWidth={1.75} /></a>{/if}
							</div>
						</TextField>
						<TextField label="Teléfono"><input class="settings-input" type="tel" bind:value={it.phone} maxlength="40" /></TextField>
						<TextField label="Dirección"><input class="settings-input" bind:value={it.place} maxlength="160" /></TextField>
						<TextField label="Horario"><textarea class="settings-input" rows="2" maxlength="300" bind:value={it.hours}></textarea></TextField>
					</div>
				</section>
				<section class="sheet own">
					<h2 class="part-title">Lo que siempre preguntan</h2>
					<p class="quiet lead">Tus bots responden con esto, todos lo mismo.</p>
					<ul class="facts" bind:this={list}>
						{#each it.facts as one (one.id)}
							<li transition:slide={eased(220)}>
								<div class="head">
									<input class="title" aria-label="De qué trata" placeholder="De qué trata" bind:value={one.title} maxlength="60" onchange={() => mine(one)} />
									<button type="button" class="tool" aria-label="Quitar «{one.title || 'sin título'}»" title="Quitar" onclick={() => (it.facts = it.facts.filter((other) => other !== one))}><Trash size={15} strokeWidth={1.75} /></button>
								</div>
								<textarea aria-label="Qué se responde: {one.title}" rows="2" maxlength="1000" placeholder="Qué se responde" bind:value={one.text} onchange={() => mine(one)}></textarea>
								{#if one.changed && one.changed.by !== 'yo'}<p class="quiet by">Lo cambió {crm.nameOf(one.changed.by)} {ago(one.changed.at, Date.now())}</p>{/if}
							</li>
						{/each}
					</ul>
					<div class="more">
						{#each missing as idea (idea)}<Button size="small" look="dashed" icon={Plus} label={idea} onclick={() => add(idea)} />{/each}
						<Button size="small" look="dashed" icon={Plus} label="Otra respuesta" onclick={() => add()} />
					</div>
				</section>
			</div>
		{/if}
	</div>
</div>

<style>
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 5rem;
	}
	.waiting {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1.75rem;
	}
	.sides {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: start;
		gap: 1.25rem;
	}
	.own {
		padding: 1rem 1.25rem 1.25rem;
	}
	h2 {
		margin-bottom: 0.75rem;
	}
	.lead {
		margin: -0.5rem 0 0.75rem;
	}
	.fields {
		display: grid;
		gap: 0.875rem;
	}
	textarea {
		field-sizing: content;
		resize: none;
	}
	.web {
		display: flex;
		align-items: center;
		gap: 0.25rem;

		& input {
			flex: 1;
			min-width: 0;
		}
	}
	.facts {
		display: grid;
		gap: 0.625rem;

		& li {
			border-radius: var(--round-md);
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
			padding: 0.5rem 0.5rem 0.75rem 1rem;
		}
		& :is(input, textarea) {
			width: 100%;
			border-radius: var(--round-xs);
			background: none;
			outline-offset: 3px;

			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
		& textarea {
			display: block;
			padding-right: 0.5rem;
			font-size: 0.9375rem;
			line-height: 1.5rem;
		}
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.title {
		flex: 1;
		min-width: 0;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.by {
		margin-top: 0.25rem;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-top: 0.75rem;
	}
	@container (width < 50rem) {
		.sides {
			grid-template-columns: minmax(0, 1fr);
			gap: 2rem;
		}
	}
</style>
