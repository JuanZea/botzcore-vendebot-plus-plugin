<script lang="ts">
	import { AccountView, Skeleton, type AccountPasskey, type AccountSession } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import type { Door } from '../../kit.ts';

	// La cuenta de la persona, como la enseña toda app de botzcore (AccountView, de @botzcore/ui): quién es, cuánto de
	// botzcore es suyo y con qué entra. Todo lo dice y lo hace la puerta de botzcore, preguntada con lo que botzcore da a
	// sus apps (client.js).
	let { shown }: { shown: boolean } = $props();
	const go = getGo();
	type Client = Door['client'];

	let who = $state<{ email: string; owner: boolean }>();
	let since = $state<number>();
	let passkeys = $state<AccountPasskey[]>();
	let sessions = $state<AccountSession[]>();
	let environments = $state<number>();
	let stale = $state(false);
	let problem = $state<string>();
	let client = $state.raw<Client>();
	$effect(() => go.door.watch((now) => (client = now.client)));

	const stats = $derived([
		{ label: environments === 1 ? 'Negocio' : 'Negocios', value: environments },
		{ label: passkeys?.length === 1 ? 'Passkey' : 'Passkeys', value: passkeys?.length },
		{ label: sessions?.length === 1 ? 'Sesión' : 'Sesiones', value: stale ? '—' : sessions?.length }
	]);

	/** Le pregunta a la puerta cada parte por separado: la que no diga deja las demás a la vista. */
	async function look(asked: Client) {
		const [self, keys, open, counted] = await Promise.allSettled([asked.self(), asked.passkeys(), asked.openSessions(), asked.environmentsCounted()]);
		if (self.status === 'fulfilled') since = self.value?.since;
		if (keys.status === 'fulfilled') passkeys = keys.value;
		if (open.status === 'fulfilled') [sessions, stale] = [open.value, false];
		else stale = open.reason instanceof asked.Stale;
		if (counted.status === 'fulfilled') environments = counted.value;
		const wrong = [self, keys, open].find((one) => one.status === 'rejected' && !(one.reason instanceof asked.Stale));
		problem = wrong?.status === 'rejected' ? (wrong.reason instanceof Error ? wrong.reason.message : 'No se pudo leer tu cuenta.') : undefined;
	}

	// Preguntado cada vez que se abre la sección.
	$effect(() => {
		if (!shown) return;
		void go.account.who().then((came) => (who = came ?? who));
		if (client) void look(client);
	});

	/** Lo hace con la puerta, y mira de nuevo lo que salió de ello, fuera lo que fuera. */
	const then = (doing: (door: Client) => Promise<void>) => async () => {
		if (!client) return;
		const asked = client;
		await doing(asked).finally(() => look(asked));
	};
</script>

{#if who}
	<AccountView
		email={who.email}
		owner={who.owner}
		{since}
		{stats}
		{passkeys}
		{sessions}
		{stale}
		{problem}
		onaddpasskey={client?.canMakePasskeys() ? then((door) => door.addPasskey()) : undefined}
		onremovepasskey={(id) => then((door) => door.removePasskey(id))()}
		onclose={(token) => then((door) => door.closeSession(token))()}
		oncloseothers={then((door) => door.closeOthers())}
		onagain={() => go.account.leave()}
		declined={(error) => client?.declined(error) ?? false}
	/>
{:else}
	<section class="settings-part">
		<h3 class="settings-heading">Tu cuenta</h3>
		<Skeleton width="100%" height="7rem" />
	</section>
{/if}
