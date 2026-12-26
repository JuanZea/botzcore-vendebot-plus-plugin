<script lang="ts">
	import { firstOf } from '../crm/said';
	import { Button, Modal, TextArea } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import type { About as Ref } from '../crm/types';
	import About from './About.svelte';
	import Faces from './Faces.svelte';
	import { titleOf } from './rooms';
	import { shell } from './shell.svelte';

	// Comentar algo de un cliente con el equipo sin salir de donde se está: a qué bot o grupo, con el cliente y lo que se señala de su
	// chat. La respuesta queda en Equipo.
	let to = $state('');
	let text = $state('');
	let about = $state.raw<Ref>();
	let field = $state<HTMLTextAreaElement>();
	const room = $derived(crm.rooms.find((one) => one.id === to));

	$effect.pre(() => {
		const asked = shell.consult;
		if (!asked) return;
		const talk = crm.talkOf(asked.contact);
		const those = new Set(asked.said);
		about = { contact: asked.contact, name: crm.contact(asked.contact)?.name ?? '', said: (talk?.said ?? []).filter((one) => those.has(one.id)).map(({ id, by, text, media }) => ({ id, by, text, ...(media && { media: $state.snapshot(media) }) })) };
		text = '';
		// De entrada, el bot que lleva ese chat.
		to = crm.data.bots.find((one) => one.id === talk?.who)?.id ?? crm.rooms[0]?.id ?? '';
	});
	const shut = () => (shell.consult = undefined);
	function done(event?: SubmitEvent) {
		event?.preventDefault();
		if (!room || !about) return;
		const owes = crm.unheard(room.id);
		if (owes) return (shell.tell(owes, { href: `/equipo?con=${room.id}`, label: 'Ver chat' }), shut());
		crm.ask(room.id, text.trim(), false, about);
		shell.tell(`Enviado a ${titleOf(room)}`, { href: `/equipo?con=${room.id}`, label: 'Ver chat' });
		shut();
	}
</script>

<Modal open={!!shell.consult} title="Comentar con el equipo" width="30rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="comentar" onsubmit={done}>
		{#if about}<About {about} onremove={(id) => (about = { ...about!, said: about!.said.filter((one) => one.id !== id) })} />{/if}
		<TextArea label="Qué quieres decirles (opcional)" bind:element={field} bind:value={text} rows={2} maxlength={2000} placeholder="¿Qué le respondemos?" onkeydown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); done(); } }} />
		<fieldset>
			<legend>A quién</legend>
			<div class="rooms">
				{#each crm.rooms as one (one.id)}
					<label class={{ on: one.id === to }}>
						<input type="radio" name="equipo" value={one.id} bind:group={to} />
						<Faces room={one} size={34} />
						<span class="what"><strong class="cut">{titleOf(one)}</strong><span class="quiet cut">{one.name ? one.bots.map(crm.nameOf).join(', ') : crm.bot(one.id)?.does}</span></span>
						<span class="dot"></span>
					</label>
				{/each}
			</div>
		</fieldset>
		<p class="quiet">{firstOf(about?.name ?? '')} no lo verá. La respuesta queda en Equipo.</p>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="comentar" look="primary" disabled={!room} label={room ? `Enviar a ${titleOf(room)}` : 'Enviar'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	legend {
		margin-bottom: 0.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
	}
	.rooms {
		display: grid;
		margin-inline: -0.5rem;
	}
	label {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.25rem;
		padding: 0.375rem 0.5rem;
		border-radius: var(--round-md);
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.on {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&:focus-within:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		& input {
			position: absolute;
			opacity: 0;
		}
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.dot {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		border: 1.5px solid var(--color-line-strong);
		border-radius: 50%;

		.on & {
			border: 0.3125rem solid var(--color-ink);
		}
	}
</style>
