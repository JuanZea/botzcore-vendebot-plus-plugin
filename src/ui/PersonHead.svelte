<script lang="ts">
	import { ToolButton } from '@botzcore/ui';
	import X from '@lucide/svelte/icons/x';
	import type { Contact } from '../crm/types';
	import Face from './Face.svelte';
	import { paper } from './paper';

	// Lo de arriba de una ficha: su cara en grande, cómo se llama y algo más. La de un cliente y la de un grupo, igual.
	let { contact, said, onshut }: { contact: Contact; said: string; onshut: () => void } = $props();
</script>

<header class="file-head person-head">
	<div class="wall" {@attach paper} aria-hidden="true"></div>
	<span class="photo"><Face who="cliente" of={contact.id} name={contact.name} size={112} /></span>
	<div class="file-name named">
		<h2>{contact.name}</h2>
		<p class="quiet">{said}</p>
	</div>
	<ToolButton label="Cerrar la ficha" icon={X} onclick={onshut} />
</header>

<style>
	/* Su cara en grande, sobre los dibujitos de los chats, como la del negocio. */
	header.file-head.person-head {
		position: relative;
		flex-direction: column;
		align-items: center;
		padding-top: 2.5rem;
		text-align: center;

		& :global(.tool) {
			position: absolute;
			top: 0.625rem;
			right: 0.625rem;
		}
	}
	.wall {
		position: absolute;
		inset: 0 0 auto;
		height: 6rem;
		border-radius: var(--radius) var(--radius) 0 0;
		overflow: hidden;
	}
	.photo {
		position: relative;
		border: 4px solid var(--surface, var(--color-card));
		border-radius: 50%;
	}
	.named {
		flex: none;
		max-width: 100%;
		padding: 0.5rem 1rem 0;
	}
</style>
