<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import { Tween } from 'svelte/motion';
	import { moodName } from '../crm/mood';

	// Cómo está un cliente, en una cara que va de feliz a triste y a enfadada según se le acaba la paciencia. No son cinco caras
	// sino una: cambia poco a poco, y al leerle algo nuevo se la ve cambiar.
	let { level, size = 24, title }: { level: number; size?: number; title?: string } = $props();
	const now = Tween.of(() => level, { duration: eased(500).duration });
	const part = $derived(now.current / 100);
	/** Verde, amarillo, naranja y rojo. */
	const hue = $derived(part < 0.45 ? 150 - (part / 0.45) * 60 : 90 - ((part - 0.45) / 0.55) * 64);
	/** La boca: hacia abajo si sonríe, hacia arriba si no. */
	const bend = $derived(6.4 - part * 12);
	const mid = $derived(15.6 + part * 1.6);
	/** El ceño, que solo se ve cuando ya está molesto. */
	const frown = $derived(Math.max(0, (part - 0.6) / 0.4));
</script>

<svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="{title ?? moodName(level)}, {level} % de urgencia">
	<title>{title ?? moodName(level)}</title>
	<circle cx="12" cy="12" r="11" fill="oklch({0.86 - part * 0.17} {0.13 + part * 0.06} {hue})" />
	<g fill="none" stroke="#2b1a12" stroke-width="1.7" stroke-linecap="round">
		<path d="M7.4 {mid - bend * 0.18}Q12 {mid + bend} 16.6 {mid - bend * 0.18}" />
		{#if frown}<path opacity={Math.min(1, frown * 3)} d="M5.9 {7.6 - frown * 1.2}L9.6 {7.2 + frown * 1.5}M18.1 {7.6 - frown * 1.2}L14.4 {7.2 + frown * 1.5}" />{/if}
	</g>
	<g fill="#2b1a12"><ellipse cx="8.4" cy={9.9 + frown * 0.8} rx="1.25" ry={1.7 - frown * 0.4} /><ellipse cx="15.6" cy={9.9 + frown * 0.8} rx="1.25" ry={1.7 - frown * 0.4} /></g>
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
</style>
