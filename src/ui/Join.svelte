<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { places } from '../crm/places.svelte';
	import { quick } from '../crm/quick.svelte';
	import { accountOf, carriedBy, type Seat } from '../crm/types';
	import { shell } from './shell.svelte';
	import { Sight } from './seeing.svelte';
	import SightView from './Sight.svelte';

	// Entrar en una cuenta del negocio: una vez, y vale para todos los bots. En WhatsApp se escanea el código; en Facebook e Instagram entra
	// la persona en la propia página, que se maneja desde aquí. Si ya se había entrado, no hay que hacer nada más.
	const asked = $derived(shell.joining);
	const bot = $derived(asked ? crm.bot(asked.bot) : undefined);
	const account = $derived(accountOf(asked?.channel ?? 'WhatsApp'));
	const scans = $derived(account === 'WhatsApp');
	const sight = new Sight();
	let seat = $state.raw<Seat>();
	let standing = $state<'opening' | 'out' | 'notice'>('opening');
	let wrong = $state('');
	let checking = $state(false);
	/** El nombre de la sesión da nombre a su carpeta: corto, que en Windows una ruta de más de 260 letras deja a WhatsApp sin cargar. */
	const short = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (one) => (one % 36).toString(36)).join('');
	/** La carpeta que se empezó y en la que no se llegó a entrar vale para la próxima vez: cada una ocupa cientos de megas. */
	const place = $derived(`vendebot-plus:entrando:${places.here.id}:${account}`);
	const begun = () => {
		const name = localStorage.getItem(place) ?? short();
		localStorage.setItem(place, name);
		return name;
	};
	/** Cada vez que se abre o se cierra, uno más: lo de antes lo nota, y para. */
	let turn = 0;
	$effect(() => {
		void asked;
		untrack(() => (asked ? void begin() : close()));
	});
	const close = () => {
		turn++;
		seat = undefined;
	};

	async function begin() {
		const mine = ++turn;
		const { bot: id, channel } = asked!;
		[standing, wrong, checking] = ['opening', '', false];
		try {
			const machine = quick.machine();
			if (!machine) throw new Error(quick.able ? 'Ninguno de tus equipos contesta. Enciende el que tiene los datos del negocio' : 'Tu botzcore no arranca programas de plugins. Actualízalo y vuelve a intentarlo');
			const had = crm.seatOf(channel);
			const its: Seat = { machine: machine.id, profile: had?.machine === machine.id ? had.profile : begun() };
			const { browser } = await quick.ask<{ browser?: string }>(its, 'look', {}, 90_000);
			if (!browser) throw new Error(`Falta Chrome o Edge en ${machine.name}. Instálalo y vuelve a intentarlo`);
			let away = 0;
			for (const until = Date.now() + 15 * 60_000; mine === turn; ) {
				if (Date.now() > until) throw new Error('Pasaron quince minutos sin entrar');
				const now = await quick.state(its, channel);
				if (mine !== turn) return;
				if (now === 'ready') {
					sight.take(false);
					crm.link(id, channel, its);
					localStorage.removeItem(place);
					shell.joining = undefined;
					shell.tell(`${crm.nameOf(id)} ya lleva ${channel}`);
					return;
				}
				seat ??= its;
				if (now === 'out' || now === 'notice') standing = now;
				// Recién entrado, la página deja en la portada: se va sola a los chats. En otra (un paso de seguridad), no se toca.
				away = now === 'away' ? away + 1 : 0;
				if (now === 'away' && (checking || (away > 1 && /^https:\/\/www\.(facebook|instagram)\.com\/(home\.php|accounts\/onetap\/?)?([?#].*)?$/.test(sight.url)))) {
					[away, checking] = [0, false];
					await quick.home(its, channel);
				}
				if (!scans && (now === 'out' || now === 'notice') && !sight.mine) sight.take(true);
				await new Promise((done) => setTimeout(done, now === 'loading' ? 700 : 1200));
			}
		} catch (why) {
			if (mine === turn) wrong = why instanceof Error ? why.message : 'El navegador del negocio no contestó';
		}
	}
	const others = $derived(carriedBy[account].filter((one) => one !== asked?.channel));
</script>

<Modal open={!!asked} title="Entrar en {account}" width={scans ? '46rem' : '60rem'} onclose={() => (shell.joining = undefined)}>
	<div class="link">
		{#if wrong}
			<p class="wrong" role="alert">{wrong}.</p>
			<Button look="primary" label="Volver a intentar" onclick={() => void begin()} />
		{:else}
			{#if scans}
				<ol>
					<li>En tu teléfono, abre WhatsApp y entra en <strong>Dispositivos vinculados</strong>.</li>
					<li>Toca <strong>Vincular un dispositivo</strong> y apunta a este código.</li>
				</ol>
			{:else}
				<p>{standing === 'notice' ? `${account} pregunta algo antes de enseñar los chats: respóndelo abajo.` : `Entra abajo con la cuenta de ${account} del negocio. Es su página de verdad, abierta en tu equipo.`} Cuando se vean los chats, esta ventana se cierra sola.</p>
			{/if}
			<div class="screen">
				{#if seat}<SightView {seat} {sight} label="Página de {account}" waiting="Abriendo {account}…" />{:else}<p class="quiet" role="status">Abriendo {account}…</p>{/if}
			</div>
			{#if !scans}<div class="after"><p class="quiet">¿Ya entraste y sigue aquí?</p><Button size="small" look="bordered" label={checking ? 'Mirando…' : 'Ir a los chats'} disabled={checking || !seat} onclick={() => (checking = true)} /></div>{/if}
			<p class="quiet">Se entra una sola vez, y vale para todos los bots del negocio{others.length ? ` y también para ${others.join(' y ')}` : ''}. La sesión queda guardada en tu equipo{scans ? ', y la puedes cerrar desde tu teléfono cuando quieras' : '. Lo que escribas va a esa página: Plus no guarda tu contraseña'}.{#if account !== 'Zeller'} {account} no permite automatizar cuentas personales y puede {scans ? 'suspender el número: mejor uno que no sea el principal' : 'limitar la cuenta: mejor una que no sea la tuya de siempre'}.{:else}{' '}Marca «Mantener la sesión iniciada» para no tener que entrar cada día.{/if}</p>
		{/if}
	</div>
</Modal>

<style>
	.wrong {
		color: var(--color-problem);
	}
	.link {
		display: grid;
		justify-items: start;
		gap: 1rem;
	}
	ol {
		display: grid;
		gap: 0.375rem;
		padding-left: 1.25rem;
		list-style: decimal;
	}
	/* La pantalla del navegador mide siempre 1280 por 800. */
	.screen {
		container-type: size;
		display: flex;
		width: 100%;
		aspect-ratio: 1280 / 800;
		overflow: hidden;
		border: 1px solid var(--color-line);
		border-radius: 0.75rem;

		& > p {
			margin: auto;
		}
	}
	.after {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}
</style>
