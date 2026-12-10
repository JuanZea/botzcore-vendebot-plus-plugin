<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';

	let { label }: { label?: string } = $props();
</script>

<div class="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
	<PageHeader title={label ?? 'No existe esta sección'} />
	<!-- Aún sin papel: solo el símbolo grabado en la superficie. -->
	<div class="cutout flex min-h-96 flex-col items-center justify-center gap-4 text-muted">
		<Mark class="pressed-mark size-32" />
		<div class="text-center">
			{#if label}
				<p class="font-medium text-ink">Pronto</p>
				<p class="text-xs">«{label}» aún no está disponible.</p>
			{:else}
				<p class="font-medium text-ink">Esta sección no existe</p>
			{/if}
		</div>
	</div>
</div>
