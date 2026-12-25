<script lang="ts">
	import { Blank, Modal, SearchField } from '@botzcore/ui';
	import { goto } from '$app/navigation';
	import { crm } from '../crm/crm.svelte';
	import Face from './Face.svelte';
	import { plain } from './plain';
	import { shell } from './shell.svelte';

	// Empezar a escribirle a alguien, o seguir donde se quedó: se elige entre los contactos del negocio.
	let asked = $state('');
	const open = $derived(shell.making === 'chat');
	const people = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		return crm.data.contacts.filter((one) => words.every((word) => plain(`${one.name} ${one.company} ${one.phone}`).includes(word))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
	});
	$effect(() => {
		if (open) asked = '';
	});
	function pick(id: string) {
		shell.making = undefined;
		void goto(`/conversaciones?con=${id}`);
	}
</script>

<Modal {open} title="Nuevo chat" width="26rem" onclose={() => (shell.making = undefined)}>
	<SearchField bind:value={asked} label="Buscar contactos" placeholder="Nombre, empresa o teléfono" onenter={() => people[0] && pick(people[0].id)} />
	<ul>
		{#each people as one (one.id)}
			<li>
				<button type="button" onclick={() => pick(one.id)}>
					<Face who="cliente" of={one.id} name={one.name} size={40} />
					<span><strong class="cut">{one.name}</strong><span class="quiet cut">{[one.company, one.channel].filter(Boolean).join(' · ')}</span></span>
				</button>
			</li>
		{:else}
			<li><Blank small title={asked.trim() ? `Nadie con «${asked.trim()}»` : 'Aún no hay contactos'}>{asked.trim() ? 'Prueba con la empresa o con menos letras.' : 'Se guardan al crear una venta.'}</Blank></li>
		{/each}
	</ul>
</Modal>

<style>
	ul {
		min-height: 16rem;
		margin: 0.5rem -0.5rem 0;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 0.5rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		& > span:last-child {
			display: grid;
			min-width: 0;
		}
	}
	strong {
		font-weight: 500;
	}
</style>
