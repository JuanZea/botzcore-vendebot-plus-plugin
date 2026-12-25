<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { quick, type Seat } from '../crm/quick.svelte';
	import { shell } from './shell.svelte';

	// Encender el modo rápido de WhatsApp para un bot. Si el negocio ya entró, no hay que hacer nada más; si no, se escanea el código aquí,
	// una vez para todos. Mientras se escanea se ve la pantalla del navegador automatizado; después ya no hace falta mirarla.
	const bot = $derived(shell.joining ? crm.bot(shell.joining) : undefined);
	let image = $state('');
	let wrong = $state('');
	/** El nombre de la sesión da nombre a su carpeta: corto, que en Windows una ruta de más de 260 letras deja a WhatsApp sin cargar. */
	const short = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (one) => (one % 36).toString(36)).join('');
	/** Cada vez que se abre o se cierra, uno más: lo de antes lo nota, y para. */
	let turn = 0;
	$effect(() => {
		const id = shell.joining;
		untrack(() => (id ? void begin(id) : turn++));
	});

	async function begin(id: string) {
		const mine = ++turn;
		[image, wrong] = ['', ''];
		try {
			const machine = quick.machine();
			if (!machine) throw new Error(quick.able ? 'Ninguno de tus equipos contesta. Enciende el que tiene los datos del negocio' : 'Tu botzcore no arranca programas de plugins. Actualízalo y vuelve a intentarlo');
			const had = crm.data.seat;
			const seat: Seat = { machine: machine.id, profile: had?.machine === machine.id ? had.profile : short() };
			const { browser } = await quick.ask<{ browser?: string }>(seat, 'look', {}, 90_000);
			if (!browser) throw new Error(`Falta Chrome o Edge en ${machine.name}. Instálalo y vuelve a intentarlo`);
			let seen = 0;
			// El código cambia cada poco: se sigue mirando mientras la persona lo escanea.
			for (const until = Date.now() + 10 * 60_000; mine === turn; ) {
				if (Date.now() > until) throw new Error('Pasaron diez minutos sin entrar');
				const now = await quick.state(seat);
				if (mine !== turn) return;
				if (now === 'ready') {
					crm.hasten(id, 'WhatsApp', seat);
					shell.joining = undefined;
					shell.tell('Modo rápido encendido en WhatsApp');
					return;
				}
				if (now === 'qr') {
					const got = await quick.ask<{ image?: string; n?: number }>(seat, 'frame', { seen });
					if (got.image) image = `data:image/jpeg;base64,${got.image}`;
					seen = got.n ?? seen;
				}
				await new Promise((done) => setTimeout(done, now === 'qr' ? 1200 : 600));
			}
		} catch (why) {
			if (mine === turn) wrong = why instanceof Error ? why.message : 'El navegador automatizado no contestó';
		}
	}
</script>

<Modal open={!!bot} title="Conectar WhatsApp" width="46rem" onclose={() => (shell.joining = undefined)}>
	<div class="link">
		{#if wrong}
			<p class="wrong" role="alert">{wrong}.</p>
			<Button look="primary" label="Volver a intentar" onclick={() => bot && begin(bot.id)} />
		{:else}
			<ol>
				<li>En tu teléfono, abre WhatsApp y entra en <strong>Dispositivos vinculados</strong>.</li>
				<li>Toca <strong>Vincular un dispositivo</strong> y apunta a este código.</li>
			</ol>
			<div class="screen" role="status" aria-busy={!image}>
				{#if image}<img src={image} alt="Pantalla de WhatsApp Web con el código para vincular tu teléfono" />{:else}<p class="quiet">Abriendo WhatsApp Web…</p>{/if}
			</div>
			<p class="quiet">Se escanea una sola vez y vale para todos los bots del negocio. La sesión queda guardada en tu equipo, y la puedes cerrar desde tu teléfono cuando quieras. WhatsApp no permite automatizar WhatsApp Web y puede suspender el número: mejor uno que no sea el principal.</p>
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
	/* La pantalla del navegador automatizado mide siempre 1280 por 800. */
	.screen {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1280 / 800;
		overflow: hidden;
		border: 1px solid var(--color-line);
		border-radius: 0.75rem;
		background: #fff;
		color: #444;
	}
	img {
		display: block;
		width: 100%;
	}
</style>
