<script lang="ts">
	import type { Component } from 'svelte';
	import Contact from '@lucide/svelte/icons/contact-round';
	import FileText from '@lucide/svelte/icons/file-text';
	import Image from '@lucide/svelte/icons/image';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Mic from '@lucide/svelte/icons/mic';
	import Package from '@lucide/svelte/icons/package';
	import Sticker from '@lucide/svelte/icons/sticker';
	import Video from '@lucide/svelte/icons/video';
	import { gistOf } from '../crm/gist';
	import type { Media, Said } from '../crm/types';

	// Un mensaje en una línea, con la seña de lo que lleva.
	let { one }: { one: Pick<Said, 'text' | 'media'> } = $props();
	const signs: Record<Media['kind'], Component<{ size?: number; strokeWidth?: number }>> = { foto: Image, video: Video, audio: Mic, sticker: Sticker, archivo: FileText, contacto: Contact, lugar: MapPin, producto: Package };
	const Sign = $derived(one.media?.[0] && signs[one.media[0].kind]);
</script>

{#if Sign}<span class="sign"><Sign size={14} strokeWidth={2} /></span>{/if}{gistOf(one)}

<style>
	.sign {
		display: inline-block;
		margin-right: 0.25rem;
		vertical-align: -0.125rem;
	}
</style>
