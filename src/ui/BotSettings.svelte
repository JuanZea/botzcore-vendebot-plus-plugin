<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Tabs } from '@ark-ui/svelte';
	import { Avatar, AvatarEditor, Button, ConfirmButton, seedOf, Segments, Select, SettingsDialog, TextArea, TextField, TextInput, ToggleRow } from '@botzcore/ui';
	import AppWindow from '@lucide/svelte/icons/app-window';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Hand from '@lucide/svelte/icons/hand';
	import IdCard from '@lucide/svelte/icons/id-card';
	import Phone from '@lucide/svelte/icons/phone';
	import Power from '@lucide/svelte/icons/power';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Smile from '@lucide/svelte/icons/smile';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { crm } from '../crm/crm.svelte';
	import { areaOf, areas, deedsOf, permits, nameLength, type Bot } from '../crm/types';
	import { goto } from '$app/navigation';
	import { call } from './call.svelte';
	import VoicePick from './VoicePick.svelte';
	import Channels from './Channels.svelte';
	import Jobs from './Jobs.svelte';
	import Rules from './Rules.svelte';
	import { shell } from './shell.svelte';

	// Lo que un bot es y puede, dispuesto como en botzcore: su perfil, su aspecto, sus reglas y, de este CRM, sus permisos.
	// Todo se guarda según se cambia.
	let { bot, onclose }: { bot?: Bot; onclose: () => void } = $props();

	// Al cerrarse se sigue viendo el que estaba, y no un diálogo vacío, mientras se va.
	let was = $state<Bot>();
	$effect.pre(() => {
		if (bot) was = bot;
	});
	const one = $derived(bot ?? was);

	const sections = {
		perfil: { name: 'Perfil', icon: IdCard },
		navegador: { name: 'Navegador', icon: AppWindow },
		aspecto: { name: 'Aspecto', icon: Smile },
		reglas: { name: 'Reglas', icon: ScrollText },
		agenda: { name: 'Programadas', icon: CalendarClock },
		permisos: { name: 'Permisos', icon: Hand }
	};

	/** Se va de botzcore, con sus conversaciones: no se deshace. */
	async function remove(bot: Bot) {
		onclose();
		try {
			await crm.fire(bot.id);
			shell.tell(`Se eliminó a ${bot.name}`);
		} catch (wrong) {
			crm.wrong = wrong instanceof Error ? wrong.message : 'botzcore no pudo eliminar el bot.';
		}
	}
	type Section = keyof typeof sections;
	let name = $state('');
	$effect.pre(() => {
		if (bot) name = bot.name;
	});
	const wrong = $derived(!name.trim() ? 'Ponle un nombre.' : crm.data.bots.some((other) => other.id !== one?.id && other.name.toLowerCase() === name.trim().toLowerCase()) ? 'Ya hay un bot con ese nombre.' : undefined);
	function rename() {
		if (bot && !wrong) bot.name = name.trim().replace(/\s+/g, ' ');
		else if (bot) name = bot.name;
	}
</script>

<SettingsDialog open={!!bot} first={"perfil" as Section} {sections} {onclose}>
	{#snippet title()}
		{#if one}<Avatar avatar={one.look} seed={seedOf(one.id)} size={22} still quiet /><span>{one.name}</span>{/if}
	{/snippet}
	{#snippet list(tab)}{@render tab('perfil')}{@render tab('navegador')}{@render tab('aspecto')}{@render tab('reglas')}{@render tab('agenda')}{@render tab('permisos')}{/snippet}
	{#snippet footer()}
		{#if one}<ConfirmButton icon={Trash} tone="danger" label="Eliminar bot" asked="¿Eliminarlo de botzcore?" onconfirm={() => void remove(one)} />{/if}
	{/snippet}
	{#snippet panes()}
		{#if one}
			{#key one.id}
				<Tabs.Content value="perfil" class="settings-pane">
					<div class="parts">
						<TextInput label="Nombre" problem={wrong} bind:value={name} maxlength={nameLength} autocomplete="off" spellcheck="false" aria-invalid={!!wrong} onchange={rename} />
						<TextArea label="A qué se dedica" hint="Es su descripción en botzcore: también les dice a los demás bots cuándo consultarle." bind:value={one.does} rows={2} maxlength={600} autocomplete="off" placeholder="Por ejemplo, atiende los chats" />
						<TextField label="Área" group hint="Solo ordena: puede hablar y hacer grupo con los de cualquier otra."><Select bind:value={() => areaOf(one), (area) => (one.area = area)} options={[...areas]} label="Área" /></TextField>
						<VoicePick bot={one} />
						<div class="reach">
							<Button icon={Team} label="Hablar con {one.name}" look="bordered" href={at(`/equipo?con=${one.id}`)} />
							<Button icon={Phone} label="Llamar" look="bordered" onclick={() => (void goto(`/equipo?con=${one.id}`), call.start(one.id))} />
						</div>
						<ul class="settings-picks">
							<ToggleRow name="Activo" bind:checked={() => !one.paused, (on) => (one.paused = !on)} aside={one.paused ? 'En pausa: no responde ni propone nada, y sus chats te esperan a ti.' : 'Responde en los chats que lleva y te propone lo siguiente.'}>
								{#snippet face()}<Power size={16} strokeWidth={1.75} />{/snippet}
							</ToggleRow>
							<ToggleRow name="Sus dudas, a Pendientes" bind:checked={() => !one.waits, (on) => (one.waits = !on || undefined)} aside={one.waits ? 'Se para a preguntarte y espera tu respuesta.' : 'Las deja en Pendientes y sigue atendiendo.'}>
								{#snippet face()}<Inbox size={16} strokeWidth={1.75} />{/snippet}
							</ToggleRow>
						</ul>
					</div>
				</Tabs.Content>
				<Tabs.Content value="navegador" class="settings-pane">
					<p class="settings-description">Los canales que atiende {one.name}, con las cuentas del negocio. Lo que llega se registra en Conversaciones.</p>
					<Channels bot={one} />
				</Tabs.Content>
				<Tabs.Content value="aspecto" class="settings-pane">
					<AvatarEditor look={one.look} seed={seedOf(one.id)} onchange={(look) => (one.look = look)} />
				</Tabs.Content>
				<Tabs.Content value="reglas" class="settings-pane">
					<p class="settings-description">Las reglas que sigue {one.name}, una por línea.</p>
					<Rules rules={one.rules ?? []} onkeep={(rules) => (one.rules = rules)} />
				</Tabs.Content>
				<Tabs.Content value="agenda" class="settings-pane">
					<p class="settings-description">Lo que {one.name} hace por su cuenta cuando le toca. Te deja el resultado en su chat, y lo que quiera decirle a un cliente espera tu visto bueno.</p>
					<Jobs bot={one.id} />
				</Tabs.Content>
				<Tabs.Content value="permisos" class="settings-pane">
					<p class="settings-description">Lo que {one.name} hace por su cuenta, y lo que te propone en «Hoy» para que lo apruebes.</p>
					<ul class="deeds">
						{#each deedsOf(crm.trade) as deed (deed.value)}
							<li>
								<span><strong>{deed.label}</strong><span class="quiet">{deed.said}</span></span>
								<Segments
									size="small"
									label={deed.label}
									options={permits}
									bind:value={() => crm.can(one.id, deed.value), (to) => crm.permit(one.id, deed.value, to)}
								/>
							</li>
						{/each}
					</ul>
				</Tabs.Content>
			{/key}
		{/if}
	{/snippet}
</SettingsDialog>

<style>
	.parts {
		display: grid;
		justify-items: start;
		gap: 1.25rem;
	}
	.parts > :global(:not(a)) {
		width: 100%;
	}
	.reach {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.deeds li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding-block: 0.75rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
		& > span {
			display: grid;
		}
	}
	strong {
		font-size: 0.875rem;
		font-weight: 500;
	}
</style>
