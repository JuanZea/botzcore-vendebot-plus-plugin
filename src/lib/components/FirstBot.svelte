<script lang="ts">
	import { tick } from 'svelte';
	import { Button } from '@botzcore/ui';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Mark from '#lib/components/Mark.svelte';
	import { getGo } from '#lib/go.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import { nameLength } from '../../botzcore/bots/name.ts';

	// El primer bot, cuando no hay ninguno: se pregunta cómo se llama, como en una conversación, y se crea al decirlo.
	// Lo mismo en Inicio que en Bots. Nada se crea sin que la persona lo pida.
	let { oncreated }: { oncreated?: (bot: string) => void } = $props();
	const go = getGo();
	const seeing = getSeeing();

	let name = $state('');
	let busy = $state(false);
	let problem = $state('');
	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !name.trim()) return;
		busy = true;
		problem = '';
		try {
			const before = new Set(seeing.seen.bots.map((one) => one.id));
			await go.bots.create(name.trim());
			name = '';
			// Cuál es, una vez Vendebot lo cuenta.
			for (let tries = 0; tries < 40 && oncreated; tries++) {
				const made = seeing.seen.bots.find((one) => !before.has(one.id));
				if (made) {
					oncreated(made.id);
					break;
				}
				await tick();
				await new Promise((wait) => setTimeout(wait, 50));
			}
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo crear el bot.';
		}
		busy = false;
	}
</script>

<div class="grid h-full place-items-center p-4 md:p-6">
	<div class="flex w-full max-w-xl flex-col gap-3">
		<div class="flex items-end gap-3">
			<Mark class="pressed-mark size-9 shrink-0" />
			<p class="said">Hola. Aquí trabaja el bot que vende por ti: atiende a tus clientes y sabe de tu negocio lo que tú le cuentes. Empecemos por crearlo.</p>
		</div>
		<form class="asked" onsubmit={create}>
			<label class="font-semibold" for="first-bot-name">¿Cómo quieres que se llame?</label>
			<div class="flex gap-2">
				<input id="first-bot-name" bind:value={name} class="field min-w-0 flex-1" placeholder="Por ejemplo «Vendedor»" maxlength={nameLength} disabled={busy} autocomplete="off" />
				<Button look="primary" type="submit" icon={ArrowRight} label={busy ? 'Creando…' : 'Crear bot'} disabled={busy || !name.trim()} />
			</div>
			<p class="text-xs text-muted">Después podrás cambiarle el nombre, el aspecto y cómo vende.</p>
			{#if problem}<p class="text-sm text-problem" role="alert">{problem}</p>{/if}
		</form>
	</div>
</div>

<style>
	.said,
	.asked {
		border-radius: calc(var(--radius) * 1.25);
		background-color: color-mix(in oklab, var(--color-card) 55%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
	}

	.said {
		padding: 0.75rem 1rem;
		line-height: 1.6;
		text-wrap: pretty;
	}

	.asked {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-left: 3rem;
		padding: 1.125rem 1.25rem;
	}

	@media (width < 40rem) {
		.asked {
			margin-left: 0;
		}
	}
</style>
