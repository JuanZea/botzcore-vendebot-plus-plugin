<script lang="ts">
	import { Tabs } from '@ark-ui/svelte';
	import { AccountView, Button, Segments, SettingsDialog, ToggleRow } from '@botzcore/ui';
	import { theme } from '@botzcore/ui/look';
	import Check from '@lucide/svelte/icons/check';
	import Download from '@lucide/svelte/icons/download';
	import Database from '@lucide/svelte/icons/database';
	import Palette from '@lucide/svelte/icons/palette';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import { places } from '../crm/places.svelte';
	import { ConfirmButton, Select } from '@botzcore/ui';
	import { paces } from '../crm/crm.svelte';
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { alerts } from '../shell/alerts.svelte';
	import { install } from '../shell/install.svelte';
	import { renew } from '../shell/renew.svelte';
	import { work } from '../crm/work.svelte';
	import { looks, wearing } from './looks.svelte';
	import { shell } from './shell.svelte';

	// La configuración, en el mismo diálogo que la de botzcore.
	const sections = { cuenta: { name: 'Cuenta', icon: UserRound }, aspecto: { name: 'Aspecto', icon: Palette }, datos: { name: 'Datos', icon: Database }, app: { name: 'Aplicación', icon: Download } };

	const inAll = $derived(places.known.own.length + places.known.joined.length);
	const counted = $derived([
		{ label: crm.data.bots.length === 1 ? 'Bot' : 'Bots', value: crm.data.bots.length },
		{ label: inAll === 1 ? 'Negocio' : 'Negocios', value: inAll },
		{ label: mine.passkeys?.length === 1 ? 'Passkey' : 'Passkeys', value: mine.passkeys?.length },
		{ label: mine.sessions?.length === 1 ? 'Sesión' : 'Sesiones', value: mine.stale ? '—' : mine.sessions?.length }
	]);

	$effect(() => {
		if (shell.settings) void mine.load();
	});
	function download() {
		const url = URL.createObjectURL(new Blob([crm.copy()], { type: 'application/json' }));
		Object.assign(document.createElement('a'), { href: url, download: `${places.here.name} ${new Date().toISOString().slice(0, 10)}.json` }).click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	type Mode = 'system' | 'light' | 'dark';
	let mode = $state<Mode>(theme.chosen() ?? 'system');
	const modes = [
		{ value: 'system' as const, label: 'Como el sistema' },
		{ value: 'light' as const, label: 'Claro' },
		{ value: 'dark' as const, label: 'Oscuro' }
	];
	// También se cambia desde la barra.
	const follow = () => (mode = theme.chosen() ?? 'system');
	$effect(() => {
		addEventListener(theme.told, follow);
		return () => removeEventListener(theme.told, follow);
	});
</script>

<SettingsDialog open={!!shell.settings} asked={shell.settings} first="aspecto" {sections} onclose={() => (shell.settings = undefined)}>
	{#snippet title()}Configuración{/snippet}
	{#snippet list(tab)}{@render tab('cuenta')}{@render tab('aspecto')}{@render tab('datos')}{@render tab('app')}{/snippet}
	{#snippet panes()}
		<Tabs.Content value="cuenta" class="settings-pane">
			<AccountView
				email={mine.email}
				owner={mine.owner}
				since={mine.since}
				stats={counted}
				passkeys={mine.passkeys}
				sessions={mine.sessions}
				stale={mine.stale}
				problem={mine.problem || undefined}
				declined={mine.declined}
				onaddpasskey={mine.canAdd ? mine.addPasskey : undefined}
				onremovepasskey={mine.removePasskey}
				onclose={mine.close}
				oncloseothers={mine.closeOthers}
				onagain={async () => void location.assign('/')}
			/>
		</Tabs.Content>
		<Tabs.Content value="aspecto" class="settings-pane">
			<div class="parts">
				<fieldset>
					<legend>Temática</legend>
					<div class="looks">
						{#each looks as one (one.value)}
							{@const { page, bar, side, card, ours, line, accent } = one.shown}
							<label class="look">
								<input type="radio" name="tematica" value={one.value} checked={wearing.worn === one.value} onchange={() => (wearing.worn = one.value)} />
								<span class="shown" aria-hidden="true" style:--page={page} style:--bar={bar} style:--side={side} style:--card={card} style:--ours={ours} style:--line={line} style:--accent={accent}>
									<span class="bar"></span>
									<span class="side"><i></i><i></i><i></i></span>
									<span class="talk"><i></i><i class="ours"></i><i></i><b></b></span>
								</span>
								<span class="name">{one.label}{#if wearing.worn === one.value}<Check size={14} strokeWidth={2.25} />{/if}</span>
								<span class="quiet">{one.said}</span>
							</label>
						{/each}
					</div>
				</fieldset>
				<div class="part">
					<p class="label">Claro u oscuro</p>
					<Segments bind:value={() => mode, (to) => ((mode = to), theme.wear(to === 'system' ? undefined : to))} options={modes} label="Claro u oscuro" />
				</div>
				<div class="part">
					<p class="label">Fondo de los chats</p>
					<Segments bind:value={() => (wearing.drawn ? 'dibujos' : 'liso'), (to) => (wearing.drawn = to === 'dibujos')} options={[{ value: 'dibujos', label: 'Dibujitos' }, { value: 'liso', label: 'Liso' }]} label="Fondo de los chats" />
				</div>
				<div class="part">
					<p class="label">Barra y botones en el teléfono</p>
					<Segments bind:value={() => (wearing.clear ? 'liquido' : 'solido'), (to) => (wearing.clear = to === 'liquido')} options={[{ value: 'liquido', label: 'Cristal líquido' }, { value: 'solido', label: 'Sólidos' }]} label="Barra y botones en el teléfono" />
				</div>
				<p class="quiet">Se guarda en este navegador y vale para todos tus negocios.</p>
			</div>
		</Tabs.Content>
		<Tabs.Content value="datos" class="settings-pane">
			<div class="parts">
				<div class="part">
					<p class="label">Dónde está</p>
					<p class="quiet">Lo de {places.here.name} se guarda en tu motor de botzcore: lo ves igual en todos tus equipos. Las fotos y los audios de los chats se quedan en el equipo desde el que los enviaste.</p>
				</div>
				<div class="part">
					<ToggleRow name="Chats con tus clientes" bind:checked={() => crm.chatting, (on) => (crm.data.chats = on)} aside={crm.chatting ? 'Plus lee y contesta los chats de las cuentas que conectes.' : 'Apagado: Plus no lee ni envía mensajes de clientes. Los que ya tenías se conservan.'} />
				</div>
				{#if crm.chatting}<div class="part">
					<p class="label">Cada cuánto se leen los canales</p>
					<div class="pace"><Select bind:value={() => String(crm.data.pace ?? 5), (to) => (crm.data.pace = Number(to))} options={paces.map((one) => ({ value: String(one), label: one === 60 ? 'Cada hora' : `Cada ${one} minutos` }))} label="Cada cuánto se leen los canales" /></div>
					<p class="quiet">Cada lectura es trabajo de un bot y gasta de tu plan de IA. {work.here ? 'Tus bots trabajan mientras esta pestaña esté abierta.' : 'Tus bots están trabajando con el CRM abierto en otra pestaña o equipo.'}</p>
				</div>{/if}
				<div class="part">
					<p class="label">Una copia</p>
					<p class="quiet">Un archivo con tus contactos, chats, ventas y pedidos.</p>
					<div><Button look="bordered" label="Descargar una copia" onclick={download} /></div>
				</div>
				<div class="part">
					<p class="label">Empezar de cero</p>
					<p class="quiet">Borra contactos, chats, ventas, pedidos y catálogo de {places.here.name}. Tus bots se quedan.</p>
					<div><ConfirmButton tone="danger" label="Vaciar los datos" asked="¿Vaciarlo todo?" onconfirm={() => (crm.restart(), (shell.settings = undefined))} /></div>
				</div>
			</div>
		</Tabs.Content>
		<Tabs.Content value="app" class="settings-pane">
			<div class="parts">
				<div class="part">
					<p class="label">Versión</p>
					<p class="quiet" role="status">
						{#if renew.trouble}{renew.trouble}
						{:else if renew.newer}Hay una versión nueva, la {renew.newer}. Usas la {renew.version}.
						{:else if renew.state === 'same'}Usas la {renew.version}, que es la última.
						{:else}Usas la {renew.version}.{/if}
					</p>
					<div>
						{#if renew.newer}<Button look="primary" icon={RefreshCw} label={renew.state === 'renewing' ? 'Actualizando…' : `Actualizar a la ${renew.newer}`} busy={renew.state === 'renewing'} onclick={() => void renew.wear()} />
						{:else}<Button look="bordered" icon={RefreshCw} label={renew.state === 'looking' ? 'Buscando…' : 'Buscar actualización'} busy={renew.state === 'looking'} onclick={() => void renew.look()} />{/if}
					</div>
					<p class="quiet">Se pone al momento, sin desinstalar nada. Tus datos se quedan.</p>
				</div>
				<div class="part">
					<p class="label">Avisos de mensajes en este equipo</p>
					{#if alerts.state === 'none'}
						<p class="quiet">Tu Vendebot todavía no envía avisos de los mensajes de tus clientes.</p>
					{:else if alerts.state === 'unable'}
						<p class="quiet">{alerts.how}</p>
					{:else if alerts.state === 'on'}
						<p class="quiet">Cuando un cliente escriba, verás aquí su nombre y su mensaje, también con la pantalla bloqueada. Al tocarlo se abre su chat.</p>
						<div class="both">
							<Button look="bordered" icon={BellRing} label="Enviar una prueba" busy={alerts.busy} onclick={() => void alerts.try()} />
							<Button look="plain" label="Quitar los avisos" disabled={alerts.busy} onclick={() => void alerts.turnOff()} />
						</div>
					{:else if alerts.state === 'off'}
						<p class="quiet">Recibe el nombre y el mensaje de quien te escriba, también con la aplicación cerrada. Se verán en la pantalla bloqueada.</p>
						<div><Button look="primary" icon={BellRing} label={alerts.busy ? 'Activando…' : 'Activar los avisos'} busy={alerts.busy} onclick={() => void alerts.turnOn()} /></div>
					{/if}
					{#if alerts.trouble || alerts.said}<p class="quiet" role="status">{alerts.trouble || alerts.said}</p>{/if}
					{#if alerts.state === 'on' || alerts.state === 'off'}<p class="quiet">Llegan mientras Plus esté abierto en el equipo que lee tus canales.</p>{/if}
				</div>
				<div class="part">
					<p class="label">Vendebot Plus en este equipo</p>
					{#if install.inside}
						<p class="quiet">Ya lo estás usando como aplicación.</p>
					{:else if install.done}
						<p class="quiet">Listo. Ábrelo desde su icono, como cualquier otra aplicación.</p>
					{:else}
						<p class="quiet">Tendrá su icono y su ventana, y se abrirá directo aquí. Usa tu misma cuenta y se actualiza solo.</p>
						{#if install.ready}<div><Button look="primary" icon={Download} label="Instalar Vendebot Plus" onclick={() => void install.ask()} /></div>
						{:else}<p class="quiet">{install.how}</p>{/if}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	{/snippet}
</SettingsDialog>

<style>
	.sample {
		margin-bottom: 1.25rem;
	}
	.parts {
		display: grid;
		gap: 1.5rem;
	}
	.part {
		display: grid;
		gap: 0.5rem;
	}
	.both {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	legend,
	.label {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.looks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
		margin-top: 0.625rem;
	}
	.look {
		display: grid;
		align-content: start;
		cursor: pointer;

		& input {
			position: absolute;
			opacity: 0;
			pointer-events: none;
		}
		& .quiet {
			font-size: 0.75rem;
			line-height: 1.125rem;
		}
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 500;
	}

	/* La temática en pequeño: su barra, su lateral y un chat. */
	.shown {
		display: grid;
		grid-template: 0.625rem 1fr / 28% 1fr;
		height: 7rem;
		overflow: hidden;
		border-radius: var(--round-md);
		background-color: var(--page);
		box-shadow: 0 0 0 1px var(--color-line-strong);
		transition: box-shadow 180ms var(--ease-fluid);

		& i,
		& b {
			display: block;
			border-radius: 0.1875rem;
		}
		& .bar {
			grid-column: 1 / -1;
			background-color: var(--bar);
		}
		& .side {
			display: grid;
			align-content: start;
			gap: 0.375rem;
			margin: 0.375rem;
			padding: 0.5rem 0.375rem;
			border-radius: 0.25rem;
			background-color: var(--side);

			& i {
				height: 0.25rem;
				background-color: color-mix(in oklab, var(--line) 60%, transparent);

				&:first-child {
					background-color: var(--accent);
				}
			}
		}
		& .talk {
			display: grid;
			align-content: end;
			justify-items: start;
			gap: 0.3125rem;
			padding: 0.5rem 0.625rem 0.5rem 0.25rem;

			& i {
				width: 52%;
				height: 0.875rem;
				background-color: var(--card);
				box-shadow: 0 1px 1px rgb(0 0 0 / 0.1);
			}
			& .ours {
				justify-self: end;
				background-color: var(--ours);
			}
			& b {
				width: 100%;
				height: 0.75rem;
				margin-top: 0.125rem;
				border-radius: 999px;
				background-color: var(--card);
			}
		}
	}
	.look:hover .shown {
		box-shadow: 0 0 0 1px var(--color-muted);
	}
	input:checked + .shown {
		box-shadow: 0 0 0 2px var(--color-ink);
	}
	input:focus-visible + .shown {
		outline: 2px solid var(--color-ink);
		outline-offset: 4px;
	}
</style>
