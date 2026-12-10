<script lang="ts">
	import Cloud from '@lucide/svelte/icons/cloud';

	// What a store looks like: the icon of the plugin that put it somewhere, which that plugin publishes beside itself
	// and botzcore hands out from its own address (cloud/plugins.ts, `icon`), so nothing of it is named here. Shown as
	// an image, where nothing in it runs; a cloud, for one whose plugin has none or that does not load.

	let { plugin, size = 16 }: { plugin: string; size?: number } = $props();

	let failed = $state(false);
	/** Whether it has come: until then it is there unseen, and it fades in rather than popping up. */
	let come = $state(false);
</script>

{#if failed}
	<Cloud {size} strokeWidth={1.75} />
{:else}
	<img src="/plugins/{plugin}/icon.svg" alt="" width={size} height={size} class:come onload={() => (come = true)} onerror={() => (failed = true)} />
{/if}

<style>
	img {
		display: block;
		object-fit: contain;
		opacity: 0;
		transition: opacity 240ms var(--ease-fluid, ease-out);

		&.come {
			opacity: 1;
		}
	}
</style>
