<script lang="ts">
	import { Markdown, mentionPartsOf } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { at } from '../shell/route.svelte';
	import { tame } from '../crm/gist';

	// Lo que dice un bot, con su formato: negritas, listas, enlaces. A quien nombra con @, con un enlace a su chat.
	let { text }: { text: string } = $props();
	function decorate(node: Element) {
		for (const one of node.querySelectorAll('[data-mention-token]')) {
			const its = mentionPartsOf(one.textContent ?? '').find((part) => part.mention)?.mention;
			if (!its) continue;
			const link = Object.assign(document.createElement('a'), { className: 'named', href: at(`/equipo?con=${its.ref}`), textContent: `@${crm.bot(its.ref)?.name ?? its.name}` });
			one.replaceWith(link);
		}
	}
</script>

<div class="formed"><Markdown text={tame(text)} {decorate} /></div>

<style>
	/* La hora del mensaje sigue a lo último que se dice, como en los demás. */
	.formed,
	.formed :global(.markdown),
	.formed :global(.block:last-child),
	.formed :global(.block:last-child > p:last-child) {
		display: inline;
		white-space: normal;
	}
	.formed :global(.block:not(:last-child)) {
		margin-bottom: 0.5rem;
	}
	.formed :global(.block + .block) {
		margin-top: 0;
	}
	.formed :global(.block:last-child > :is(ul, ol)) {
		margin-block: 0;
	}
	.formed :global(.named) {
		font-weight: 600;
	}
</style>
