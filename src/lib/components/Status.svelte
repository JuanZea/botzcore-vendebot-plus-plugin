<script lang="ts">
	let { status }: { status: string } = $props();
	const kind = $derived(
		status === 'activo' || status === 'bot' ? 'chip-ok' : status === 'necesita' || status === 'pausado' ? 'chip-warn' : ''
	);
	const label = $derived(
		({ activo: 'Activo', pausado: 'Pausado', borrador: 'Borrador', bot: 'Bot atiende', necesita: 'Te necesita' } as Record<string, string>)[status] ?? status
	);
</script>

<span class="chip {kind}">{label}</span>
