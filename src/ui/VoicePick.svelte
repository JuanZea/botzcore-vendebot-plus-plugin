<script lang="ts">
	import { Button, Select, TextField } from '@botzcore/ui';
	import Volume from '@lucide/svelte/icons/volume-2';
	import type { Bot } from '../crm/types';
	import { utter, voices } from './call.svelte';

	// Con qué voz habla un bot en las llamadas: una de las que trae este equipo.
	let { bot }: { bot: Bot } = $props();
	let all = $state.raw(voices());
	$effect(() => {
		const read = () => (all = voices());
		read();
		// El navegador las carga aparte, y avisa.
		globalThis.speechSynthesis?.addEventListener('voiceschanged', read);
		return () => globalThis.speechSynthesis?.removeEventListener('voiceschanged', read);
	});
	const nameOf = (voice: SpeechSynthesisVoice) => voice.name.replace(/^(Microsoft|Google) /, '').replace(/ (Online|Desktop).*| - .*/, '');
	function hear() {
		speechSynthesis.cancel();
		speechSynthesis.speak(utter(bot.id, `Hola, soy ${bot.name}. Así sueno cuando hablamos.`));
	}
</script>

{#if all.length}
	<TextField label="Voz en las llamadas" group>
		<div>
			<Select bind:value={() => (all.some((one) => one.name === bot.voice) ? bot.voice! : ''), (to) => (bot.voice = to || undefined)} options={[{ value: '', label: 'La que le toque' }, ...all.map((one) => ({ value: one.name, label: nameOf(one) }))]} label="Voz en las llamadas" />
			<Button icon={Volume} label="Oír" onclick={hear} />
		</div>
	</TextField>
{/if}

<style>
	div {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
</style>
