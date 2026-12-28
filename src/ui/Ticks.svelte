<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import type { Said } from '../crm/types';

	/** Hasta dónde llegó algo propio, como en WhatsApp: una marca si salió, dos si le llegó, y dos azules si lo leyó. */
	let { one, answered = 0 }: { one: Pick<Said, 'at' | 'got'>; /** Cuándo contestó por última vez: quien contesta después, lo leyó. */ answered?: number } = $props();
	const got = $derived(one.at < answered ? 'leido' : one.got);
	const said = $derived(got === 'leido' ? 'Leído' : got === 'entregado' ? 'Entregado' : 'Enviado');
</script>

<span class={{ read: got === 'leido' }} role="img" aria-label={said} title={said}>{#if got}<CheckCheck size={15} strokeWidth={2} />{:else}<Check size={14} strokeWidth={2} />{/if}</span>

<style>
	span {
		display: inline-flex;
	}
	.read {
		color: var(--read, light-dark(#0a7cc4, #53bdeb));
	}
</style>
