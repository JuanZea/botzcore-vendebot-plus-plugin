<script lang="ts">
	import Mail from '@lucide/svelte/icons/mail';
	import Phone from '@lucide/svelte/icons/phone';
	import type { Channel } from '../crm/types';
	import type { AdSite } from '../crm/types';
	import { facebook, google, instagram, messenger, meta, tiktok, whatsapp, zeller } from './marks';

	// Por dónde escribe alguien: la marca de su canal, en su color. Marketplace no tiene una suya: lleva la de Facebook, que es donde
	// está. El correo y el teléfono no son de nadie, y llevan un signo.
	let { channel, size = 20 }: { channel: Channel | AdSite; size?: number } = $props();
	const marks = {
		WhatsApp: { path: whatsapp, ground: '#25d366', part: 0.64 },
		Messenger: { path: messenger, ground: '#0866ff', part: 0.62 },
		Instagram: { path: instagram, ground: 'radial-gradient(circle at 28% 108%, #fdd35c 8%, #fd5949 42%, #d6249f 62%, #285aeb 100%)', part: 0.62 },
		// El círculo es parte de su marca: ocupa todo, y la «f» deja ver el blanco de detrás.
		Marketplace: { path: facebook, ground: 'radial-gradient(#fff 64%, transparent 66%)', part: 1, ink: '#0866ff' },
		Zeller: { path: zeller, ground: '#0b6b45', part: 0.8 },
		Meta: { path: meta, ground: '#0467df', part: 0.68 },
		TikTok: { path: tiktok, ground: '#000', part: 0.56 },
		Google: { path: google, ground: '#4285f4', part: 0.58 },
		Correo: { icon: Mail, ground: '#6b6b75' },
		Llamada: { icon: Phone, ground: '#6b6b75' }
	} satisfies Record<Channel | AdSite, { ground: string } & ({ path: string; part: number; ink?: string } | { icon: typeof Mail })>;
	const mark = $derived(marks[channel]);
</script>

<span role="img" aria-label={channel} style:--size="{size}px" style:background={mark.ground}>
	{#if 'path' in mark}
		<svg viewBox="0 0 24 24" width={size * mark.part} height={size * mark.part} fill={'ink' in mark ? mark.ink : '#fff'} aria-hidden="true"><path d={mark.path} /></svg>
	{:else}<mark.icon size={size * 0.58} strokeWidth={2.25} />{/if}
</span>

<style>
	span {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		color: #fff;
	}
</style>
