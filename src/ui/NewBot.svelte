<script lang="ts">
	import { goto } from '$app/navigation';
	import { Avatar, Button, defaultLook, Modal, Select, shapes, TextField, tints, type Look } from '@botzcore/ui';
	import Dices from '@lucide/svelte/icons/dices';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { areas, nameLength, type Area } from '../crm/types';
	import { shell } from './shell.svelte';

	// Un bot a punto de crearse, visto como será: su cara, que se cambia por otra con el dado, su nombre y a qué se dedica.
	// Lo demás se le pone después, en lo suyo.
	let { open = $bindable(false) }: { open?: boolean } = $props();

	const pick = <T,>(among: readonly T[], but?: T): T => {
		const left = among.filter((one) => one !== but);
		return left[Math.floor(Math.random() * left.length)];
	};
	const colors = tints.filter((one) => one !== 'mono');
	const bodies = shapes.filter((one) => one !== 'folder');
	const names = ['Lumen', 'Nilo', 'Brisa', 'Kiwi', 'Tinta', 'Pomelo', 'Bruma', 'Mango', 'Duna', 'Menta', 'Chispa', 'Moka'];

	let look = $state.raw<Look>(defaultLook);
	let seed = $state(0);
	let name = $state('');
	let does = $state('');
	let area = $state<Area>('ventas');
	let field = $state<HTMLInputElement>();
	let busy = $state(false);
	/** Mientras se crea no cuenta: el que ya aparece con ese nombre es él. */
	const taken = $derived(!busy && crm.data.bots.some((one) => one.name.toLowerCase() === name.trim().toLowerCase()));

	function another() {
		look = { ...defaultLook, shape: pick(bodies, look.shape), tint: pick(colors, look.tint), eyes: Math.random() < 0.5 ? 'visor' : 'pill' };
		seed = Math.floor(Math.random() * 1000);
	}
	$effect(() => {
		if (!open) return;
		untrack(() => {
			another();
			name = pick(names.filter((one) => !crm.data.bots.some((bot) => bot.name === one))) ?? '';
			does = '';
			area = shell.area ?? 'ventas';
			shell.area = undefined;
		});
	});

	let trouble = $state('');
	async function make(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim() || taken || busy) return;
		busy = true;
		trouble = '';
		try {
			const id = await crm.hire({ name: name.trim().replace(/\s+/g, ' '), does: does.trim(), area, look });
			open = false;
			void goto(`/bots?bot=${id}`, { reset: false });
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'botzcore no pudo crear el bot.';
		} finally {
			busy = false;
		}
	}
</script>

<Modal {open} title="Nuevo bot" width="24rem" onclose={() => (open = false)} initialFocusEl={() => field ?? null}>
	<form id="nuevo-bot" onsubmit={make} novalidate>
		<div class="stage">
			<Avatar avatar={look} size={104} {seed} watch playful soft quiet />
			<button type="button" class="tool" aria-label="Otro aspecto" title="Otro aspecto" onclick={another}><Dices size={16} strokeWidth={1.75} /></button>
		</div>
		<TextField label="Nombre" problem={taken ? 'Ya hay un bot con ese nombre.' : trouble || undefined}>
			<input class="settings-input" bind:this={field} bind:value={name} maxlength={nameLength} autocomplete="off" spellcheck="false" aria-invalid={taken} onfocus={() => field?.select()} />
		</TextField>
		<TextField label="Área" group><Select bind:value={area} options={[...areas]} label="Área" /></TextField>
		<TextField label="A qué se dedica">
			<input class="settings-input" bind:value={does} maxlength="600" autocomplete="off" placeholder={{ ventas: 'Por ejemplo, atiende los chats', marketing: 'Por ejemplo, publica y trae clientes', atencion: 'Por ejemplo, resuelve reclamos', operaciones: 'Por ejemplo, coordina las entregas' }[area]} />
		</TextField>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={() => (open = false)} />
		<Button type="submit" form="nuevo-bot" look="primary" label={busy ? 'Creando…' : name.trim() ? `Crear a ${name.trim()}` : 'Crear bot'} disabled={!name.trim() || taken || busy} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		height: 9rem;

		& .tool {
			position: absolute;
			right: 0;
			bottom: 0;
		}
	}
</style>
