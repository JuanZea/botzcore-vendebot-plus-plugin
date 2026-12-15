<script lang="ts">
	import { Button, ClaudeMark, CodexMark, ConfirmButton, CopilotMark, Modal, Segments } from '@botzcore/ui';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import Check from '@lucide/svelte/icons/check';
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import Copy from '@lucide/svelte/icons/copy';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import List from '@lucide/svelte/icons/list';
	import Turning from '@lucide/svelte/icons/loader-circle';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserRoundPlus from '@lucide/svelte/icons/user-round-plus';
	import { untrack } from 'svelte';
	import type { Body, Harness, Login } from '../../kit.ts';
	import { harnessName, planName, type Asked, type Found } from './provided.ts';
	import ModelList from './ModelList.svelte';

	type Engine = Asked;
	type Signed = Body['signed'];

	// The bodies of one of the person's machines: each a harness (Claude Code, Codex, Copilot) with an account, called what
	// they called it, which a bot answers as. A body has a home of its own on that machine, made by its engine
	// (engine/src/brain/bodies.rs), in which they log the harness in once, with the harness's own login. botzcore
	// keeps no key: its engine runs that login there (engine/src/brain/login.rs), and here is only where to sign in and
	// what to do on that page; so it is signed in from wherever this page is, which need not be that machine.

	type Props = {
		/** The engine of the machine on show, where it is reached for. */
		engine: Engine | undefined;
		/** What that machine is called. */
		machine: string;
		/** The bodies there. */
		found: Found;
		/** Makes one there: the one made, where it is known. Rejects with why, in the person's words. */
		onmake: (name: string, harness: Harness) => Promise<Body | undefined>;
		/** Takes one off there. Rejects with why. */
		onremove: (body: string) => Promise<void>;
		/** Something may have changed of how they stand: they are asked after anew. */
		onchanged: (body: string) => void;
	};

	let { engine, machine, onmake, onremove, onchanged, found }: Props = $props();
	let modelAccount = $state<string>();

	/** What each column of the buttons of a row may hold: see `room`. */
	const columns = [
		[{ icon: ArrowRightLeft, label: 'Cambiar' }],
		[
			{ icon: LogOut, label: 'Salir' },
			{ icon: LogIn, label: 'Entrar' }
		],
		[
			{ icon: Trash2, label: 'Eliminar' },
			{ icon: Plus, label: 'Añadir' }
		],
		[{ icon: List, label: 'Modelos' }]
	];

	/** How many accounts are in sight at once: those past them are scrolled to. */
	const SEEN = 4;

	/** Has the list as high as its first accounts in sight, whatever each measures, and again as they change. */
	function fit(list: HTMLElement, _count: number) {
		const measure = () => {
			const rows = [...list.children] as HTMLElement[];
			const last = rows[SEEN - 1];
			list.style.maxHeight = rows.length > SEEN && last ? `${last.offsetTop + last.offsetHeight - rows[0].offsetTop}px` : '';
		};
		const watching = new ResizeObserver(measure);
		watching.observe(list);
		measure();
		return { update: measure, destroy: () => watching.disconnect() };
	}

	const bodies = $derived(found && found !== 'unasked' ? found : []);
	const modelBody = $derived(bodies.find((body) => body.id === modelAccount && body.version !== null && body.signed !== 'out' && body.signed !== 'unknown'));

	/**
	 * How a body stands, in a few words for its badge, the tone of that badge, and what it means for the reader: never
	 * taken to be one way where it is not known.
	 */
	function standingOf(body: Body): { said: string; tone: 'good' | 'warn' | 'problem' | 'quiet'; means?: string } {
		if (body.version === null) return { said: 'No instalado', tone: 'problem', means: `instala ${harnessName[body.harness]} en esta máquina` };
		const signed: Signed = body.signed;
		if (signed === 'out') return { said: 'Sin sesión', tone: 'warn' };
		if (signed === 'subscription') return { said: body.plan ? planName(body.plan) : 'Suscripción', tone: 'good', means: 'no pagas por respuesta' };
		if (signed === 'api') return { said: 'API', tone: 'good', means: 'pagas cada respuesta por uso' };
		if (signed === 'other') return { said: 'Sesión iniciada', tone: 'good' };
		return { said: 'Sin saber', tone: 'quiet', means: 'no se sabe cómo está su sesión' };
	}

	// What went wrong, kept while it folds away so its words do not vanish first.
	let problem = $state('');
	let failed = $state(false);
	function fail(error: unknown, otherwise: string) {
		problem = error instanceof Error ? error.message : otherwise;
		failed = true;
	}

	/** Each harness's mark. */
	const marks = { claude: ClaudeMark, codex: CodexMark, copilot: CopilotMark } satisfies Record<Harness, unknown>;

	// The one being made. A body is an account to the person: that is the word they read for it, never «body».
	// It opens when asked, in a dialog, and so does the login of one of them: one dialog, holding one or the other.
	const programs: { harness: Harness; maker: string; with: string }[] = [
		{ harness: 'claude', maker: 'Anthropic', with: 'Plan o API' },
		{ harness: 'codex', maker: 'OpenAI', with: 'ChatGPT o API' },
		{ harness: 'copilot', maker: 'GitHub', with: 'GitHub o token' }
	];
	let adding = $state(false);
	const listed = $derived(found !== undefined && found !== 'unasked');
	const makerOpen = $derived(listed && adding);
	let name = $state('');
	let harness = $state<Harness>('claude');
	let making = $state(false);
	let field = $state<HTMLInputElement>();
	/** The name it is given where none is typed: one of the usual ones not taken there yet. */
	const suggested = $derived.by(() => {
		const taken = new Set(bodies.map((body) => body.name.trim().toLowerCase()));
		return ['Personal', 'Trabajo'].find((one) => !taken.has(one.toLowerCase())) ?? `Cuenta ${bodies.length + 1}`;
	});

	function add() {
		if (open) void stop();
		adding = true;
		failed = false;
		// Once the dialog is in the page.
		setTimeout(() => field?.focus(), 60);
	}

	function cancel() {
		adding = false;
		name = '';
	}

	async function make(event: SubmitEvent) {
		event.preventDefault();
		if (making) return;
		making = true;
		failed = false;
		try {
			const made = await onmake(name.trim() || suggested, harness);
			name = '';
			// Made to be logged in: that is the next thing to do, so the dialog goes on to it, without closing between.
			if (made && made.version !== null) begin(made);
			adding = false;
		} catch (error) {
			fail(error, 'No se pudo añadir.');
		} finally {
			making = false;
		}
	}

	// The login under way here, of one of them: where to sign in, and which engine runs it, taken at the click so
	// that what is chosen meanwhile changes nothing of it. Kept while it folds away. Its engine is asked for nothing
	// until the person asks (`ask`): choosing how to sign in only chooses, so nothing starts on its own and no code is
	// asked for that is not used. One `keying` is not a login of its engine at all: a key of the harness's API is asked
	// for here, and given to it in one go (Codex, whose key it reads), so its `login` is known from the start.
	type Doing = {
		body: Body;
		keyed: boolean;
		keying: boolean;
		login: Login | null;
		engine: Engine;
		asking: boolean;
		opened: boolean;
		pasting: boolean;
		stopped: boolean;
	};
	let doing = $state<Doing>();
	let open = $state(false);
	let asking = $state<string | undefined>();
	let code = $state('');
	let copied = $state(false);
	let pasted = $state<HTMLInputElement>();

	function anew(body: Body, engine: Engine, keyed: boolean): Doing {
		const keying = keyed && body.harness !== 'claude';
		const login: Login | null = keying ? { body: body.id, turn: -1, page: keysAt[body.harness], code: null, pastes: true } : null;
		return { body, keyed, keying, login, engine, asking: false, opened: false, pasting: false, stopped: false };
	}

	/** The dialog to sign one in, open at once: with its plan, until another way is chosen. */
	function begin(body: Body) {
		const asked = engine;
		if (!asked) return;
		// One at a time here: one of another, or of this one, that was under way is stopped.
		if (open && doing) void stop();
		failed = false;
		doing = anew(body, asked, false);
		code = '';
		copied = false;
		// The maker gives way to it in the same dialog, never closing between.
		open = true;
		adding = false;
	}

	/** Another way to sign in: only chosen. What its engine had under way for the one before is stopped. */
	function choose(keyed: boolean) {
		const now = doing;
		if (!now || now.keyed === keyed || now.asking) return;
		if (!now.keying && now.login) {
			now.stopped = true;
			void now.engine.unlogin(now.body.id);
		}
		failed = false;
		doing = anew(now.body, now.engine, keyed);
		code = '';
		copied = false;
	}

	/** Its engine starts the login, asked by the person: where to sign in, and the code to type there where there is one. */
	async function ask() {
		const now = doing;
		if (!now || now.keying || now.login || now.asking) return;
		now.asking = true;
		failed = false;
		try {
			const given = await now.engine.login(now.body.id, now.keyed);
			if ('refused' in given) throw new Error(given.refused);
			// Given to one closed or left meanwhile: its engine is told to stop it, unless one of the same is asked anew.
			if (now.stopped || doing !== now) {
				const again = doing && doing.body.id === now.body.id && (doing.asking || (doing.login && !doing.keying));
				if (!again) void now.engine.unlogin(now.body.id);
				return;
			}
			now.login = given.given;
		} catch (error) {
			if (doing === now && !now.stopped) fail(error, 'No se pudo preguntar al motor.');
		} finally {
			now.asking = false;
		}
	}

	/**
	 * Claude Code's page to sign in on is made anew each time, so it is not known at the click: a tab is opened at once,
	 * empty, and sent there once it is, as a browser lets a page open a tab only while the click is fresh. Not given,
	 * the tab is closed.
	 */
	async function openAsked() {
		const now = doing;
		if (!now || now.asking) return;
		const tab = window.open('', '_blank');
		// What it goes to is someone else's page: it is given no hold on this one.
		if (tab) tab.opener = null;
		opened();
		await ask();
		if (doing === now && now.login && !now.stopped) {
			if (tab) tab.location.href = now.login.page;
			if (now.login.pastes) setTimeout(() => pasted?.focus(), 60);
		} else tab?.close();
	}

	/** The page to sign in on is opened where this page is: once it is, what comes after is what to look at. */
	function opened() {
		if (!doing) return;
		doing.opened = true;
		if (doing.login?.pastes) setTimeout(() => pasted?.focus(), 60);
	}

	async function paste(event: SubmitEvent) {
		event.preventDefault();
		const now = doing;
		if (!now || !now.login || now.pasting || !code.trim()) return;
		now.pasting = true;
		failed = false;
		if (now.keying) {
			const given = await now.engine.key(now.body.id, code.trim());
			now.pasting = false;
			if ('refused' in given) {
				fail(new Error(given.refused), '');
				return;
			}
			code = '';
			open = false;
			onchanged(now.body.id);
			return;
		}
		const refused = await now.engine.paste(now.body.id, code.trim());
		// What comes next is that it ends: told by its engine (`logged`), and seen to below.
		if (refused) {
			now.pasting = false;
			fail(new Error(refused), '');
		}
	}

	async function stop() {
		const now = doing;
		if (!now) return;
		now.stopped = true;
		open = false;
		// Nothing of its engine under way where none was asked for; one being asked is stopped as it comes (`ask`).
		if (!now.keying && now.login) await now.engine.unlogin(now.body.id);
	}

	// How the one under way ended, as its engine tells every app: logged in, it folds away and how they stand is asked
	// anew; not, unless it was stopped here, it says so.
	$effect(() => {
		const logged = engine?.logged;
		untrack(() => {
			const now = doing;
			if (!logged || !now || now.keying || !now.login || logged.body !== now.body.id || logged.turn !== now.login.turn || !open) return;
			open = false;
			onchanged(now.body.id);
			if (!logged.well && !now.stopped) fail(new Error(`No se pudo iniciar sesión en ${now.body.name}. Vuelve a intentarlo.`), '');
		});
	});

	async function logout(body: Body) {
		const asked = engine;
		if (!asked || asking) return;
		asking = `${body.id}.logout`;
		failed = false;
		try {
			const given = await asked.logout(body.id);
			if ('refused' in given) throw new Error(given.refused);
			onchanged(body.id);
		} catch (error) {
			fail(error, 'No se pudo cerrar la sesión.');
		} finally {
			asking = undefined;
		}
	}

	async function remove(body: Body) {
		if (asking) return;
		asking = `${body.id}.remove`;
		failed = false;
		try {
			await onremove(body.id);
			if (doing?.body.id === body.id) open = false;
		} catch (error) {
			fail(error, 'No se pudo quitar.');
		} finally {
			asking = undefined;
		}
	}

	/** What is on the clipboard, into the field: a code or a key is pasted far more than typed. */
	async function fromClipboard() {
		try {
			const read = (await navigator.clipboard.readText()).trim();
			if (read) code = read;
		} catch {
			// Not allowed to read it here: the field takes it pasted by hand.
		}
		pasted?.focus();
	}

	async function copy() {
		if (!doing?.login?.code) return;
		try {
			await navigator.clipboard.writeText(doing.login.code);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			// Nothing to copy with here: the code is there to be read.
		}
	}

	/** The ways each harness signs in, where there is more than one to choose: with its plan, or with a key of its API. */
	const waysOf: Record<Harness, { value: 'plan' | 'keyed'; label: string; title?: string }[]> = {
		claude: [
			{ value: 'plan', label: 'Suscripción', title: 'Con tu plan de Claude: no pagas por respuesta' },
			{ value: 'keyed', label: 'Cuenta de API', title: 'Con tu cuenta de la Console: pagas cada respuesta por uso' }
		],
		codex: [
			{ value: 'plan', label: 'ChatGPT', title: 'Con tu plan de ChatGPT: no pagas por respuesta' },
			{ value: 'keyed', label: 'Clave de API', title: 'Con una clave de la plataforma de OpenAI: pagas cada respuesta por uso' }
		],
		copilot: [
			{ value: 'plan', label: 'GitHub', title: 'Con tu cuenta de GitHub y su plan de Copilot' },
			{ value: 'keyed', label: 'Token', title: 'Con un token de GitHub con el permiso «Copilot Requests»' }
		]
	};

	/**
	 * Where the code of a plan is typed, of those whose page is always the same: it opens at the click that asks for the
	 * code, which comes while it loads. Claude Code's is made anew each time, so it is asked for first.
	 */
	const devicesAt: Partial<Record<Harness, string>> = {
		codex: 'https://auth.openai.com/codex/device',
		copilot: 'https://github.com/login/device'
	};

	/** Where a key is made, of those that sign in with one. */
	const keysAt: Record<Harness, string> = {
		claude: 'https://console.anthropic.com/settings/keys',
		codex: 'https://platform.openai.com/api-keys',
		copilot: 'https://github.com/settings/personal-access-tokens/new'
	};

	/** What the dialog holds: the login once one is under way, the maker otherwise; kept while it closes. */
	const shown = $derived(open || makerOpen);
	let holding = $state<'maker' | 'login'>('maker');
	$effect.pre(() => {
		if (open) holding = 'login';
		else if (makerOpen) holding = 'maker';
	});

	function closed() {
		if (open) void stop();
		else cancel();
	}

	/** What the key of each is called, with its article, and how it looks. */
	const keyWord: Record<Harness, { a: 'a' | 'o'; the: string; one: string; looks: string }> = {
		claude: { a: 'a', the: 'la clave', one: 'una clave', looks: 'sk-ant-…' },
		codex: { a: 'a', the: 'la clave', one: 'una clave', looks: 'sk-…' },
		copilot: { a: 'o', the: 'el token', one: 'un token', looks: 'github_pat_…' }
	};

	/** Who keeps the page to sign in on, as the person knows them. */
	const keeper: Record<Harness, string> = { claude: 'Anthropic', codex: 'OpenAI', copilot: 'GitHub' };
</script>

<div class="bodies">
	<p class="bodies-label">Cuentas</p>

	{#if found === undefined}
		<p class="bodies-of">Comprobando…</p>
	{:else if found === 'unasked'}
		<p class="bodies-of">No se pudo preguntar al motor de «{machine}»: no responde ahora, o es anterior a esto.</p>
	{:else if !bodies.length}
		<p class="bodies-of">Aún no hay ninguna: sin una cuenta, tus bots no pueden responder aquí.</p>
	{/if}

	<!-- The accounts, three of them in sight and the rest scrolled to; the row to add one under them, always in sight. -->
	<ul class="list" class:scrolls={bodies.length > SEEN} use:fit={bodies.length}>
		{#each bodies as body (body.id)}
			{@const signedIn = body.version !== null && body.signed !== 'out' && body.signed !== 'unknown'}
			{@const standing = standingOf(body)}
			{@const Mark = marks[body.harness]}
			<li class="body">
				<!-- Whose it is, large and faint behind its left end, as the engine's mark stands behind its box (MachinesView). -->
				<span class="body-mark {body.harness}" aria-hidden="true">
					<Mark size={72} colored />
				</span>
				<span class="body-text">
					<span class="body-top">
						<span class="body-name">{body.name}</span>
						{#key standing.said}
							<span class="badge {standing.tone}"><span class="dot"></span>{standing.said}</span>
						{/key}
					</span>
					<span class="body-kind">
						{harnessName[body.harness]}{body.version ? ` ${body.version}` : ''}{#if standing.means}<span class="sep">·</span>{standing.means}{/if}
					</span>
				</span>
				<!-- Every button in every row, disabled where it cannot be: no gaps, so the columns read as columns. -->
				<span class="body-acts">
					<span class="act">
						{@render room(3)}
						<Button size="small" icon={List} label="Modelos" aria-label="Modelos de {body.name}" disabled={!engine || !signedIn || asking !== undefined} onclick={() => (modelAccount = body.id)} />
					</span>
					<span class="act">
						{@render room(0)}
						<Button size="small" icon={ArrowRightLeft} label="Cambiar" aria-label="Cambiar de cuenta en {body.name}" disabled={asking !== undefined || !signedIn} onclick={() => begin(body)} />
					</span>
					<span class="act">
						{@render room(1)}
						{#if signedIn}
							<ConfirmButton size="small" icon={LogOut} label="Salir" asked="¿Cerrar sesión?" tone="danger" busy={asking === `${body.id}.logout`} disabled={asking !== undefined} onconfirm={() => logout(body)} />
						{:else}
							<Button size="small" icon={LogIn} label="Entrar" aria-label="Iniciar sesión en {body.name}" disabled={asking !== undefined || body.version === null} onclick={() => begin(body)} />
						{/if}
					</span>
					<span class="act">
						{@render room(2)}
						<ConfirmButton size="small" icon={Trash2} label="Eliminar" asked="¿Eliminar la cuenta?" tone="danger" busy={asking === `${body.id}.remove`} disabled={asking !== undefined} onconfirm={() => remove(body)} />
					</span>
				</span>
			</li>
		{/each}
	</ul>
	{#if listed}
		<ul class="list" class:scrolls={bodies.length > SEEN}>
			<!-- A row as the accounts are, its button where theirs are, and a mark of no program in particular. -->
			<li class="body adding">
				<span class="body-mark" aria-hidden="true">
					<UserRoundPlus size={72} strokeWidth={1.5} />
				</span>
				<span class="body-text">
					<span class="body-top"><span class="body-name">Nueva cuenta</span></span>
					<span class="body-kind">De Claude Code, Codex o Copilot</span>
				</span>
				<span class="body-acts">
					{#each [0, 1] as at (at)}<span class="act">{@render room(at)}</span>{/each}
					<span class="act">
						{@render room(2)}
						<Button size="small" icon={Plus} label="Añadir" aria-label="Añadir una cuenta" onclick={add} />
					</span>
				</span>
			</li>
		</ul>
	{/if}

	<div class="fold" inert={!failed || shown}>
		<p class="settings-problem" role="alert">{problem}</p>
	</div>
</div>

<!--
  What may stand in a column of the buttons, there and unseen, so that the column is as wide as the widest of them in
  every row and the buttons of one row stand under those of the next. One asking twice grows past it, in its row alone.
-->
{#snippet room(at: number)}
	{#each columns[at] as one (one.label)}
		<span class="room" aria-hidden="true" inert><Button size="small" icon={one.icon} label={one.label} /></span>
	{/each}
{/snippet}

<!-- What is done apart: making one, or signing one in, which follows making it without the dialog closing between. -->
<!-- The account's name, in the colour of its program: what it is called stands out without quotes. -->
{#snippet signingIn()}
	{#if doing}Iniciar sesión en <span class="named {doing.body.harness}">{doing.body.name}</span>{/if}
{/snippet}

<!-- Wide enough that each of its lines says itself in one. -->
<Modal open={!!modelBody} title="Modelos" said={modelBody ? `${modelBody.name} · ${harnessName[modelBody.harness]}` : undefined} width="33rem" onclose={() => (modelAccount = undefined)}>
	{#if modelBody}{#key modelBody.id}<ModelList body={modelBody} />{/key}{/if}
</Modal>

<Modal
	open={shown}
	width="38rem"
	title={holding === 'login' && doing ? signingIn : 'Nueva cuenta'}
	said={holding === 'login' && doing ? `${harnessName[doing.body.harness]}, con la cuenta que quieres usar.` : 'Con ella responderán tus bots aquí.'}
	onclose={closed}
>
	{#snippet mark()}
		{#if holding === 'login' && doing}
			{@const Mark = marks[doing.body.harness]}
			<Mark size={22} colored />
		{:else}
			<UserRoundPlus size={20} strokeWidth={1.75} />
		{/if}
	{/snippet}

	{#if holding === 'login' && doing}
		{@const given = doing.login}
		{@const site = keeper[doing.body.harness]}
		{@const ways = waysOf[doing.body.harness]}
		{@const device = doing.keyed ? undefined : devicesAt[doing.body.harness]}
		<div class="doing">
			{#if ways.length > 1}
				<div class="way">
					<span class="way-said">Inicia sesión con</span>
					<Segments
						size="small"
						value={doing.keyed ? 'keyed' : 'plan'}
						options={ways}
						label="Con qué inicias sesión en {doing.body.name}"
						disabled={doing.asking || doing.pasting}
						onchange={(way) => choose(way === 'keyed')}
					/>
				</div>
			{/if}
			<ol class="steps">
				<li class="step" class:done={doing.opened}>
					<span class="step-n" aria-hidden="true">{#if doing.opened}<Check size={11} strokeWidth={3} />{:else}1{/if}</span>
					<span class="step-said">
						{#if doing.keying}{#if doing.body.harness === 'copilot'}Crea un token en GitHub con el permiso «Copilot Requests».{:else}Crea {keyWord[doing.body.harness].one} en {site}, o usa una que ya tengas.{/if}{:else}Entra en {site} con {doing.keyed ? 'tu cuenta de la Console' : 'la cuenta que quieres usar'}.{/if}
					</span>
					{#if given}
						<Button size="small" look={doing.opened ? 'plain' : 'primary'} icon={ExternalLink} label="Abrir {site}" href={given.page} target="_blank" rel="noopener noreferrer" onclick={opened} />
					{:else if device}
						<!-- The page is known, so it opens at once, and its code is asked for meanwhile. -->
						<Button size="small" look="primary" icon={ExternalLink} label="Abrir {site}" href={device} target="_blank" rel="noopener noreferrer" onclick={() => { opened(); void ask(); }} />
					{:else}
						<!-- Its page is not known until asked for: the tab opens at once, and goes there when it is. -->
						<Button size="small" look="primary" icon={ExternalLink} label="Abrir {site}" busy={doing.asking} onclick={openAsked} />
					{/if}
				</li>
				{#if given?.code || device}
					<li class="step" class:next={doing.opened}>
						<span class="step-n" aria-hidden="true">2</span>
						<span class="step-said">{given?.code || doing.asking ? 'Escribe allí este código.' : 'Escribe allí el código que saldrá aquí.'}</span>
						{#if given?.code}
							<span class="device">
								<code>{given.code}</code>
								<Button size="small" icon={copied ? Check : Copy} aria-label="Copiar el código" onclick={copy} />
							</span>
						{:else if doing.asking}
							<span class="device coming">
								<Turning size={13} strokeWidth={2} class="turning" />
								Pidiendo el código a {site}…
							</span>
						{/if}
					</li>
				{:else if given?.pastes || !doing.keying}
					<li class="step" class:next={doing.opened}>
						<span class="step-n" aria-hidden="true">2</span>
						<span class="step-said">{doing.keying ? `Pega aquí ${keyWord[doing.body.harness].the}.` : 'Pega aquí el código que te da.'}</span>
						<form class="paste" onsubmit={paste}>
							<span class="paste-field">
								<input
									class="settings-input paste-code"
									type={doing.keying ? 'password' : 'text'}
									bind:this={pasted}
									bind:value={code}
									placeholder={doing.keying ? keyWord[doing.body.harness].looks : 'Código'}
									autocomplete="off"
									spellcheck="false"
									aria-label={doing.keying ? `${keyWord[doing.body.harness].the} de ${site}` : `Código de ${site}`}
									disabled={doing.pasting || !given}
								/>
								<span class="paste-from">
									<Button size="small" icon={ClipboardPaste} aria-label="Pegar del portapapeles" disabled={doing.pasting || !given} onclick={fromClipboard} />
								</span>
							</span>
							<Button type="submit" size="small" look="primary" label="Entrar" busy={doing.pasting} disabled={!given || !code.trim()} />
						</form>
					</li>
				{/if}
			</ol>
			<div class="doing-end">
				<span class="waiting">
					{#if given?.code || doing.pasting}
						<Turning size={13} strokeWidth={2} class="turning" />
						{doing.pasting ? (doing.keying ? `Dándosel${keyWord[doing.body.harness].a} a ${harnessName[doing.body.harness]}…` : 'Comprobando el código…') : 'Esperando a que entres…'}
					{:else}
						{doing.keying ? (doing.body.harness === 'copilot' ? 'El token lo' : 'La clave la') : 'La sesión la'} guarda {harnessName[doing.body.harness]}, no Vendebot.
					{/if}
				</span>
			</div>
		</div>
	{:else}
		<form class="make" onsubmit={make}>
			<fieldset class="programs">
				<legend class="make-label">Programa</legend>
				<div class="program-list">
					{#each programs as program (program.harness)}
						{@const Mark = marks[program.harness]}
						<label class="program {program.harness}" class:on={harness === program.harness}>
							<input type="radio" name="harness" value={program.harness} bind:group={harness} />
							<span class="program-mark" aria-hidden="true"><Mark size={56} colored /></span>
							<span class="program-name">{harnessName[program.harness]}</span>
							<span class="program-maker">de {program.maker}</span>
							<span class="program-with">{program.with}</span>
							<span class="program-tick" aria-hidden="true"><Check size={11} strokeWidth={3} /></span>
						</label>
					{/each}
				</div>
			</fieldset>

			<div class="make-field">
				<label class="make-label" for="body-name">Nombre</label>
				<input id="body-name" class="settings-input make-name" type="text" bind:this={field} bind:value={name} maxlength="40" placeholder={suggested} autocomplete="off" />
				<p class="make-hint">Para reconocerla cuando elijas con cuál responde cada bot.</p>
			</div>

			<div class="make-end">
				<Button label="Cancelar" onclick={cancel} disabled={making} />
				<Button type="submit" look="primary" busy={making} label="Añadir e iniciar sesión" />
			</div>
		</form>
	{/if}

	<div class="fold" inert={!failed || !shown}>
		<p class="settings-problem" role="alert">{problem}</p>
	</div>
</Modal>

<style>
	.bodies {
		margin-top: 1rem;
	}

	.bodies-label {
		color: var(--color-ink);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.bodies-of {
		margin-top: 0.375rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1.125rem;
		animation: appear 280ms var(--ease-fluid);
	}

	.list {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.625rem;

		& + & {
			margin-top: 0.5rem;
		}

		/* Past three, the accounts scroll; the row under them keeps the same room for the bar, so their buttons still line up. */
		&.scrolls {
			overflow-y: auto;
			scrollbar-gutter: stable;
		}

		&.scrolls:not(:has(.body:not(.adding))) {
			overflow-y: hidden;
		}
	}

	.body {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		position: relative;
		isolation: isolate;
		overflow: clip;
		gap: 0 0.875rem;
		padding: 0.75rem 0.75rem 0.75rem 4.25rem;
		border-radius: var(--radius);
		background-color: var(--surface);
		box-shadow: inset 0 0 0 1px var(--color-line);
		animation: appear 280ms var(--ease-fluid);
		transition: box-shadow 200ms var(--ease-fluid);

		&:hover {
			box-shadow: inset 0 0 0 1px var(--color-line-strong);
		}
	}

	/* Centred on the card: when what to type grows in under it, it glides down with it. */
	.body-mark {
		position: absolute;
		top: 50%;
		left: -0.875rem;
		z-index: -1;
		/* Each program's in the colours of its logo; the one of no program, in ink. */
		color: var(--color-ink);
		opacity: 0.22;
		pointer-events: none;
		transform: translateY(-50%) rotate(-12deg);
		transition: opacity 220ms var(--ease-fluid);

		& :global(svg) {
			display: block;
		}

		.adding & {
			opacity: 0.1;
		}
	}

	.body:hover .body-mark {
		opacity: 0.3;
	}

	.body.adding:hover .body-mark {
		opacity: 0.14;
	}

	.body-text {
		display: grid;
		flex: 1 1 12rem;
		gap: 0.1875rem;
		min-width: 0;
	}

	.body-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.body-name {
		color: var(--color-ink);
		font-size: 0.875rem;
		font-weight: 600;
	}

	.badge {
		--tone: var(--color-muted);
		display: inline-flex;
		align-items: center;
		gap: 0.3125rem;
		padding: 0.0625rem 0.5rem 0.0625rem 0.4375rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--tone) 12%, transparent);
		color: color-mix(in oklab, var(--tone) 85%, var(--color-ink));
		font-size: 0.6875rem;
		font-weight: 500;
		line-height: 1.125rem;
		animation: appear 280ms var(--ease-fluid);

		&.good {
			--tone: var(--color-good);
		}

		&.warn {
			--tone: var(--color-warning);
		}

		&.problem {
			--tone: var(--color-problem);
		}
	}

	.dot {
		width: 0.375rem;
		height: 0.375rem;
		border-radius: 50%;
		background-color: var(--tone);
	}

	.body-kind {
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1.125rem;
		font-variant-numeric: tabular-nums;
	}

	.sep {
		margin: 0 0.375rem;
		opacity: 0.6;
	}

	.body-acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.25rem;
		margin-left: auto;
	}

	/* Each of its column, as wide as the widest it may hold (`room`), its button in its middle. */
	.act {
		display: inline-grid;
		justify-items: center;
		align-items: center;

		& > :global(*) {
			grid-area: 1 / 1;
		}
	}

	.room {
		visibility: hidden;
		pointer-events: none;
	}

	.fold {
		display: grid;
		grid-template-rows: 1fr;
		transition: grid-template-rows 280ms var(--ease-fluid), opacity 280ms var(--ease-fluid);
	}

	.fold[inert] {
		grid-template-rows: 0fr;
		opacity: 0;
	}

	.fold > * {
		min-height: 0;
		overflow: hidden;
	}

	/* As far under what it is of as that is from the card's edge. */
	.doing {
		display: grid;
		gap: 0.5rem;
	}

	.way {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding: 0 0.5rem 0.25rem;
	}

	.way-said {
		color: var(--color-muted);
		font-size: 0.75rem;
	}

	.steps {
		display: grid;
		gap: 0.375rem;
	}

	/* Each thing to do, numbered: the one done ticked off and faded, the one to do next brought forward. */
	.step {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.625rem;
		/* The same all round: what is pressed at its end stands as far from its edges as its number does. */
		padding: 0.5rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 3%, transparent);
		transition:
			opacity 240ms var(--ease-fluid),
			background-color 240ms var(--ease-fluid);

		&.done {
			opacity: 0.6;
		}

		&.next {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
	}

	.step-n {
		display: grid;
		flex: none;
		place-items: center;
		width: 1.125rem;
		height: 1.125rem;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
		color: var(--color-muted);
		font-size: 0.625rem;
		font-weight: 600;
		transition:
			background-color 240ms var(--ease-fluid),
			color 240ms var(--ease-fluid);

		.done & {
			background-color: var(--color-good);
			box-shadow: none;
			color: var(--color-page);
		}
	}

	.step-said {
		flex: 1 1 10rem;
		min-width: 0;
		color: var(--color-ink);
		font-size: 0.75rem;
		line-height: 1.125rem;
	}

	/* The code Codex gives, large enough to be typed from at a glance. */
	.device {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.1875rem 0.1875rem 0.1875rem 0.75rem;
		border-radius: var(--round-sm);
		background-color: var(--surface);
		box-shadow: inset 0 0 0 1px var(--color-line);

		/* Within the box's edge, as what pastes is within the field's. */
		& :global(.settings-button.settings-button) {
			width: 1.625rem;
			height: 1.625rem;
			border-radius: var(--round-xs);
		}

		& code {
			font-size: 0.9375rem;
			font-weight: 600;
			letter-spacing: 0.08em;
			user-select: all;
		}
	}

	/* Short, beside what it says: what is pasted there is long, but it is given, not read. */
	.paste {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		flex: 0 1 auto;
		margin-left: auto;
	}

	/* What pastes from the clipboard sits at the field's end, within it. */
	.paste-field {
		position: relative;
		display: flex;
		width: 14rem;
		min-width: 0;
	}

	/* Smaller than the field, so what lights under the pointer stays within its edge. */
	.paste-from {
		position: absolute;
		top: 50%;
		right: 0.25rem;
		translate: 0 -50%;
		display: flex;

		& :global(.settings-button.settings-button) {
			width: 1.5rem;
			height: 1.5rem;
			border-radius: var(--round-xs);
		}
	}

	/* As tall as the button beside it. */
	.paste-code {
		flex: 1;
		min-width: 0;
		height: 2rem;
		padding: 0 2.25rem 0 0.625rem;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.8125rem;

		&:disabled {
			opacity: 0.6;
		}
	}

	/* Its words under the steps' numbers. */
	.doing-end {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding-left: 0.5rem;
	}

	.device.coming {
		gap: 0.375rem;
		padding: 0.375rem 0.75rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		animation: appear 280ms var(--ease-fluid);

		& :global(.turning) {
			animation: turning 1s linear infinite;
		}
	}
	.waiting {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		color: var(--color-muted);
		font-size: 0.6875rem;
		line-height: 1rem;
		animation: appear 280ms var(--ease-fluid);

		& :global(.turning) {
			animation: turning 1s linear infinite;
		}
	}

	@keyframes turning {
		to {
			rotate: 360deg;
		}
	}

	/* Its edge dashed: a place for one, not one. */
	.adding {
		box-shadow: none;
		outline: 1px dashed var(--color-line-strong);
		outline-offset: -1px;
		background-color: transparent;

		&:hover {
			box-shadow: none;
		}

		& .body-name {
			color: var(--color-muted);
		}
	}

	/* The maker: a card as the accounts are, with each program on a tile of its own. */
	.make {
		display: grid;
		gap: 1rem;
	}

	.make-label {
		padding: 0;
		color: var(--color-ink);
		font-size: 0.75rem;
		font-weight: 600;
	}

	.programs legend {
		margin-bottom: 0.5rem;
	}

	.program-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
		gap: 0.5rem;
	}

	/* Its mark large and faint in its corner, as on the accounts' cards: brought forward when it is the one chosen. */
	.program {
		position: relative;
		isolation: isolate;
		overflow: clip;
		display: grid;
		align-content: start;
		gap: 0.0625rem;
		padding: 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 3%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
		cursor: pointer;
		transition:
			box-shadow 200ms var(--ease-fluid),
			background-color 200ms var(--ease-fluid);

		input {
			position: absolute;
			opacity: 0;
			pointer-events: none;
		}

		&:hover {
			box-shadow: inset 0 0 0 1px var(--color-line-strong);
		}

		&:has(input:focus-visible) {
			box-shadow: inset 0 0 0 1px var(--color-line-strong), 0 0 0 3px color-mix(in oklab, var(--color-ink) 12%, transparent);
		}

		&.on {
			background-color: transparent;
			box-shadow: inset 0 0 0 1.5px var(--color-ink);
		}
	}

	.program-mark {
		position: absolute;
		right: -0.75rem;
		bottom: -0.875rem;
		z-index: -1;
		opacity: 0.16;
		pointer-events: none;
		transform: rotate(-12deg);
		transition:
			opacity 220ms var(--ease-fluid),
			transform 320ms var(--ease-fluid);

		& :global(svg) {
			display: block;
		}

		.program.on & {
			opacity: 0.3;
			transform: rotate(-12deg) scale(1.08);
		}
	}

	.program-name {
		color: var(--color-ink);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.program-maker,
	.program-with {
		color: var(--color-muted);
		font-size: 0.6875rem;
		line-height: 1rem;
	}

	.program-with {
		margin-top: 0.5rem;
	}

	.program-tick {
		position: absolute;
		top: 0.625rem;
		right: 0.625rem;
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background-color: var(--color-ink);
		color: var(--color-page);
		opacity: 0;
		scale: 0.6;
		transition:
			opacity 200ms var(--ease-fluid),
			scale 200ms var(--ease-fluid);
	}

	.program.on .program-tick {
		opacity: 1;
		scale: 1;
	}

	.make-field {
		display: grid;
		gap: 0.375rem;
	}

	.make-name {
		height: 2.25rem;
		font-size: 0.8125rem;
	}

	.make-hint {
		color: var(--color-muted);
		font-size: 0.6875rem;
		line-height: 1rem;
	}

	.make-end {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	/*
	 * The account's name in the colours of its program's logo: Anthropic's clay, Copilot's purple (and GitHub's lighter
	 * one on dark), and the gradient of Codex's icon, across the name, its darker half where the page is light.
	 */
	.named {
		&.claude {
			color: #d97757;
		}

		&.copilot {
			color: light-dark(#8534f3, #c898fd);
		}

		&.codex {
			background-image: linear-gradient(to right, light-dark(#7a9dff, #b1a7ff), light-dark(#3941ff, #7a9dff));
			background-clip: text;
			color: transparent;
		}
	}
</style>
