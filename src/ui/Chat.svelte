<script lang="ts">
	import { alerts } from '../shell/alerts.svelte';
	import { at } from '../shell/route.svelte';
	import { type Attachment, Button, Input, TextInput, tintOf, ToolButton } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Clock from '@lucide/svelte/icons/clock';
	import Ticks from './Ticks.svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ContactRound from '@lucide/svelte/icons/contact-round';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Package from '@lucide/svelte/icons/package';
	import Plus from '@lucide/svelte/icons/plus';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Copy from '@lucide/svelte/icons/copy';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import Reply from '@lucide/svelte/icons/reply';
	import History from '@lucide/svelte/icons/history';
	import Search from '@lucide/svelte/icons/search';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import SmilePlus from '@lucide/svelte/icons/smile-plus';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import X from '@lucide/svelte/icons/x';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { SvelteSet } from 'svelte/reactivity';
	import { crm } from '../crm/crm.svelte';
	import { heard, keep, shrink } from '../crm/files';
	import HoldNote from './HoldNote.svelte';
	import { gistOf, wordsOf } from '../crm/gist';
	import { places } from '../crm/places.svelte';
	import { dayOf, hour, firstOf } from '../crm/said';
	import { carries, isOpen, reactsWith, type Contact, type Media, type Said, isWeb } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Comments from './Comments.svelte';
	import Answers from './Answers.svelte';
	import Face from './Face.svelte';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import { marked, plain } from './plain';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';
	import { lens } from './lens';
	import { firstPage, near } from './near';
	import { swipe } from './swipe';
	import Gist from './Gist.svelte';
	import MediaView from './MediaView.svelte';
	import { act, copy, selected, menuHere, optionsOf, written } from './talking';
	import { paper } from './paper';

	// Lo que se habla con un contacto, como se ve y se usa en WhatsApp: lo suyo a un lado y lo que se le contestó al otro, lo
	// dijera un bot o la persona. Lo que se escribe aquí es para el cliente, no para el bot.
	let { contact }: { contact: Contact } = $props();
	const talk = $derived(crm.talkOf(contact.id));
	const said = $derived(talk?.said ?? []);
	const who = $derived(talk?.who ?? 'yo');
	const draft = $derived(crm.draftFor(contact.id));
	const coming = $derived(crm.coming(contact));
	const first = $derived(contact.group ? contact.name : firstOf(contact.name));
	/** De un grupo, quién puede preguntar en él. */
	const about = $derived.by(() => {
		const names = (contact.group?.asks ?? []).flatMap((one) => crm.bot(one)?.name ?? []);
		return names.length ? `Grupo · ${new Intl.ListFormat('es').format(names)} ${names.length === 1 ? 'puede' : 'pueden'} preguntar aquí` : `Grupo · ${contact.channel}`;
	});
	const deals = $derived(crm.dealsOf(contact.id));
	/** La venta a la que va lo que se guarda de aquí. */
	const deal = $derived(deals.find(isOpen) ?? deals[0]);
	/** El bot que lleva su canal, si es de los que van por una cuenta; y si falta entrar en ella, que entonces no sale nada. */
	const way = $derived(crm.wayOf(contact));
	/** El bot que está ahora en este chat, y qué hace: se le ve leer, pensar y escribir. */
	const busy = $derived(crm.busyWith(contact.id));
	const cut = $derived(crm.cutOff(contact));
	// Del chat que se está leyendo aquí no se avisa a este equipo.
	$effect(() => {
		void [alerts.state, contact.id];
		return untrack(() => alerts.reading(contact));
	});
	const byId = $derived(new Map(said.map((one) => [one.id, one])));

	/** Cuántos se pintan, contando desde el último: los de antes, al ir subiendo hacia ellos. */
	let shown = $state(firstPage(48));
	async function earlier(many = shown + 16) {
		const [high, top] = [thread?.scrollHeight ?? 0, thread?.scrollTop ?? 0];
		shown = many;
		await tick();
		// Lo que se añade arriba no mueve lo que se está leyendo.
		if (thread) thread.scrollTop = top + thread.scrollHeight - high;
	}

	/** Los mensajes por día, y los seguidos de uno mismo juntos: solo el primero lleva pico, y nombre si es de un bot. */
	const days = $derived.by(() => {
		const out: { day: string; runs: Said[][] }[] = [];
		for (const one of said.slice(-shown)) {
			const day = dayOf(one.at);
			let last = out.at(-1);
			if (last?.day !== day) out.push((last = { day, runs: [] }));
			const run = last.runs.at(-1);
			if (run && run[0].by === one.by && run[0].from === one.from) run.push(one);
			else last.runs.push([one]);
		}
		return out;
	});
	/** Lo leyó, que se sepa, si escribió después. */
	const answered = $derived(said.findLast((one) => one.by === 'cliente')?.at ?? 0);

	// Lo último, a la vista: al abrirla y al llegar algo.
	let thread = $state<HTMLElement>();
	let far = $state(false);
	const down = (behavior: ScrollBehavior = 'instant') => thread?.scrollTo({ top: thread.scrollHeight, behavior });
	$effect(() => {
		void [said.length, draft?.id];
		void tick().then(() => down());
	});
	// Lo que cambia de alto después (la letra al llegar, una propuesta al escribirse) no aleja de lo último a quien estaba en ello.
	$effect(() => {
		const lines = thread?.firstElementChild;
		if (!lines) return;
		const grown = new ResizeObserver(() => far || down());
		grown.observe(lines);
		return () => grown.disconnect();
	});
	$effect(() => crm.seen(contact.id));
	async function goTo(id: string) {
		const back = said.length - said.findIndex((one) => one.id === id);
		if (back > shown) await earlier(back + 20);
		thread?.querySelector(`[data-said="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	// Desde el equipo se viene a un mensaje concreto (`en`).
	$effect(() => {
		const id = page.url.searchParams.get('en');
		if (id && untrack(() => byId.has(id))) void tick().then(() => setTimeout(() => goTo(id), 120));
	});

	let text = $state('');
	let field = $state<HTMLElement | null>(null);
	let answering = $state<Said>();

	// Lo que se va a mandar con el mensaje: se prepara mientras se escribe, y sale cuando está listo.
	type Bringing = Attachment & { media?: Media };
	let files = $state<Bringing[]>([]);
	const preparing = $derived(files.some((one) => !one.media && !one.trouble));
	let nth = 0;
	function attach(given: File[]) {
		const taken = given.slice(0, Math.max(0, 10 - files.length));
		for (const file of taken) {
			if (!can.files && !file.type.startsWith('image/')) {
				shell.tell(`Por ${contact.channel}, Plus solo envía texto y fotos`);
				continue;
			}
			if (!can.photos && !file.type.startsWith('audio/') && !/\.(pdf|txt|docx?|xlsx?|pptx?)$/i.test(file.name)) {
				shell.tell(`Por ${contact.channel}, Plus envía textos, audios y documentos (PDF, Word, Excel, PowerPoint o TXT). Las fotos y los videos se mandan desde ${contact.channel}`);
				continue;
			}
			// Una foto se hace más pequeña; lo demás va como es.
			const largest = isWeb(contact.channel) && !file.type.startsWith('image/') ? 8 * 1024 * 1024 : 25_000_000;
			const kind = file.type.startsWith('image/') ? 'foto' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'archivo';
			const key = ++nth;
			const whole = kind === 'archivo' ? undefined : URL.createObjectURL(file);
			const its = { name: file.name, type: file.type, size: file.size };
			files.push({ key, ...its, held: file.size, whole, ...(kind === 'foto' && { preview: whole }), ...(file.size <= largest ? { kept: { id: String(key), ...its } } : { trouble: `Pesa más de ${Math.round(largest / 1_048_576)} MB` }) });
			if (file.size <= largest) void prepare(key, kind, file);
		}
		return given.length - taken.length;
	}
	async function prepare(key: number, kind: 'foto' | 'video' | 'audio' | 'archivo', file: File) {
		const mine = () => files.find((one) => one.key === key);
		try {
			let media: Media;
			if (kind === 'foto') {
				const { file: small, width, height } = await shrink(file);
				media = { kind, src: await keep(small), width, height };
			} else if (kind === 'audio') media = { kind, src: await keep(file), ...(await heard(file)) };
			else if (kind === 'video') media = { kind, src: await keep(file) };
			else media = { kind, src: await keep(file), name: file.name, size: file.size };
			const one = mine();
			if (one) one.media = media;
		} catch {
			const one = mine();
			if (one) Object.assign(one, { trouble: 'No se pudo abrir', kept: undefined });
		}
	}
	function detach(key: number) {
		files = files.filter((one) => one.key !== key);
	}
	const sends = $derived<Option[][]>([
		[
			...(crm.data.products?.length ? [{ value: 'producto', label: `${crm.trade.catalog.title}: enviar uno`, icon: Package }] : []),
			{ value: 'contacto', label: 'Contacto', icon: ContactRound },
			...(crm.data.business?.place ? [{ value: 'lugar', label: 'Ubicación del negocio', icon: MapPin }] : [])
		]
	]);
	function bring(what: string) {
		const place = crm.data.business?.place;
		if (what === 'lugar' && place) return crm.write(contact.id, '', undefined, [{ kind: 'lugar', name: places.here.name, place }]);
		shell.sending = { what: what as 'producto' | 'contacto', to: contact.id };
	}
	/** Cómo es la burbuja, según lo que lleva: sin fondo, ceñida a una foto, o la de siempre. */
	const shapeOf = ({ media, text }: Said) => ({
		bare: !text && media?.every((it) => it.kind === 'sticker'),
		framed: media?.some((it) => ['foto', 'video', 'lugar', 'producto'].includes(it.kind)),
		silent: !text && !!media?.length
	});
	let sending = $state(false);
	$effect(() => {
		if (!sending || preparing) return;
		sending = false;
		untrack(send);
	});
	function send() {
		// Pulsado antes de que la foto esté lista: sale sola en cuanto lo esté.
		if (preparing) return void (sending = true);
		if (files.some((one) => one.trouble) || (!text.trim() && !files.length)) return;
		crm.write(contact.id, text.trim(), answering?.id, files.flatMap((one) => one.media ?? []));
		for (const one of files) if (one.preview) URL.revokeObjectURL(one.preview);
		files = [];
		text = '';
		answering = undefined;
	}

	// Se le escribe al cliente o, sin que él lo vea, al bot que lleva su chat. Cada uno con lo suyo a medio escribir.
	const can = $derived(carries(contact.channel));
	/** Quién dijo algo que no es del negocio: en un grupo, cada uno el suyo. */
	const tellerOf = (one: Said) => (contact.group ? (one.from ?? 'Alguien') : first);
	/** Un color para cada quien, siempre el mismo. */
	const hueOf = (name: string) => [...name].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 9973, 7) * 137 % 360;
	const helper = $derived(contact.group ? undefined : crm.bot(who) ?? way?.bot ?? crm.data.bots[0]);
	let commenting = $state(false);
	const toBot = $derived(commenting && !!helper);
	let aside = $state('');
	function turnTo(bot: boolean) {
		commenting = bot;
		void tick().then(() => field?.focus());
	}
	function comment(media?: Media[]) {
		if (!helper || (crm.typing?.room === helper.id && !crm.askedIn(helper.id)) || (!aside.trim() && !media)) return;
		const its = answering && $state.snapshot(answering);
		crm.ask(helper.id, media ? '' : aside.trim(), false, { contact: contact.id, name: contact.name, said: its ? [{ id: its.id, by: its.by, text: its.text, ...(its.media && { media: its.media }) }] : [] }, media);
		if (!media) aside = '';
		answering = undefined;
	}

	// Buscar en ella: lo que coincide se señala, y se va de uno a otro desde el más reciente.
	let finding = $state(false);
	let asked = $state('');
	let step = $state(0);
	const searchable = $derived(said.map((one) => ({ one, text: plain(wordsOf(one)) })).reverse());
	const hits = $derived.by(() => {
		const wanted = plain(asked);
		return wanted ? searchable.filter(({ text }) => text.includes(wanted)).map(({ one }) => one) : [];
	});
	const hit = $derived(hits[step]);
	$effect(() => {
		if (finding && hit) goTo(hit.id);
	});
	function turn(by: number) {
		if (hits.length) step = (step + by + hits.length) % hits.length;
	}

	// Elegir varios mensajes, para copiarlos o guardarlos juntos.
	let choosing = $state(false);
	const chosen = new SvelteSet<string>();
	const picked = $derived(said.filter((one) => chosen.has(one.id)));
	let lastPicked: string | undefined;
	function choose(id?: string) {
		finding = false;
		choosing = true;
		lastPicked = id;
		chosen.clear();
		if (id) chosen.add(id);
	}

	/** Pone o quita uno; con Mayús, también todos los que hay desde el último. */
	function pick(id: string, event: MouseEvent) {
		const on = !chosen.has(id);
		const [from, to] = [said.findIndex((one) => one.id === lastPicked), said.findIndex((one) => one.id === id)].sort((a, b) => a - b);
		const those = event.shiftKey && from >= 0 ? said.slice(from, to + 1).map((one) => one.id) : [id];
		for (const one of those) on ? chosen.add(one) : chosen.delete(one);
		lastPicked = id;
	}
	const whole = $derived(!!said.length && chosen.size === said.length);
	/** Hace algo con los elegidos, y se deja de elegir. */
	const withThem = (work: (text: string) => void) => () => {
		work(picked.length > 1 ? written(contact, picked) : wordsOf(picked[0]));
		choosing = false;
	};
	const jobs = $derived([
		{ label: 'Copiar', icon: Copy, does: withThem((text) => void copy(text)) },
		...(crm.data.bots.length ? [{ label: 'Equipo', icon: Team, does: withThem(() => (shell.consult = { contact: contact.id, said: picked.map((one) => one.id) })) }] : []),
		...(deal ? [{ label: 'Nota', icon: StickyNote, does: withThem((text) => crm.keep('nota', deal.id, text)) }, { label: 'Tarea', icon: ListTodo, does: withThem((text) => crm.keep('tarea', deal.id, text)) }] : [])
	]);

	function onact(value: string) {
		if (value === 'buscar') {
			choosing = false;
			finding = true;
		} else if (value === 'seleccionar') choose();
		else act(value, contact, true);
	}

	const messageOptions = $derived<Option[][]>([
		[
			...(can.quote || toBot ? [{ value: 'responder', label: toBot && helper ? `Comentar a ${helper.name}` : 'Responder', icon: Reply }] : []),
			{ value: 'copiar', label: 'Copiar', icon: Copy },
			{ value: 'elegir', label: 'Seleccionar', icon: SquareCheck }
		],
		[
			...(crm.data.bots.length ? [{ value: 'equipo', label: 'Comentar con el equipo', icon: Team }] : []),
			...(deal ? [{ value: 'tarea', label: 'Crear tarea', icon: ListTodo }, { value: 'nota', label: 'Guardar como nota', icon: StickyNote }] : [])
		]
	]);
	function onmessage(value: string, one: Said) {
		if (value.startsWith('reaccion:')) return crm.react(contact.id, one.id, value.slice(9));
		if (value === 'responder') {
			answering = one;
			setTimeout(() => field?.focus(), 50);
		}
		if (value === 'copiar') void copy(taken || one.text);
		if (value === 'elegir') choose(one.id);
		if (value === 'equipo') shell.consult = { contact: contact.id, said: [one.id] };
		if (value === 'tarea' || value === 'nota') crm.keep(value, deal.id, one.text);
	}

	// El clic derecho: sobre un mensaje, lo suyo; sobre el fondo, lo de la conversación.
	let over = $state<Said>();
	/** Con qué se reacciona en su plataforma, si deja; y si el menú se abrió solo para eso. */
	const canReact = $derived(reactsWith[contact.channel]);
	let reacting = $state(false);
	/** Lo que se tenía seleccionado al abrir el menú: es lo que se copia. */
	let taken = '';
	function point(event: Event) {
		if (event.type === 'contextmenu') taken = selected();
		reacting = !!(event.target as Element).closest('.react-here');
		over = byId.get((event.target as Element).closest<HTMLElement>('[data-said]')?.dataset.said ?? '');
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !(finding || choosing || answering)) return;
		event.stopPropagation();
		finding = choosing = false;
		answering = undefined;
	}
</script>

{#snippet words(one: Said)}{#if finding}{#each marked(one.text, asked) as part, at (at)}{#if part.hit}<mark class={{ now: one === hit }}>{part.text}</mark>{:else}{part.text}{/if}{/each}{:else}{one.text}{/if}{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="talking" data-channel={contact.channel} aria-label="Conversación con {contact.name}" {onkeydown}>
	<header>
		<a {@attach shell.phone.current ? lens : undefined} class={['back', shell.phone.current ? 'round' : 'tool']} href={at(`/conversaciones`)} aria-label="Volver a las conversaciones" onclick={(event) => shell.back(event)}><ChevronLeft size={shell.phone.current ? 24 : 18} strokeWidth={1.75} /></a>
		{#if finding}
			<div class={['finding', { glass: shell.phone.current }]}>
			<!-- svelte-ignore a11y_autofocus -->
			<TextInput label="Buscar en la conversación" inline enterkeyhint="search" autocomplete="off" autofocus placeholder="Buscar en la conversación" bind:value={asked} oninput={() => (step = 0)} onkeydown={(event) => event.key === 'Enter' && (event.preventDefault(), turn(event.shiftKey ? -1 : 1))} />
			<span class="quiet figures count" role="status">{!asked.trim() ? '' : hits.length ? `${step + 1} de ${hits.length}` : 'Nada'}</span>
			<ToolButton label="Anterior en el tiempo" icon={ChevronUp} title="Anterior" disabled={hits.length < 2} onclick={() => turn(1)} />
			<ToolButton label="Siguiente en el tiempo" icon={ChevronDown} title="Siguiente" disabled={hits.length < 2} onclick={() => turn(-1)} />
			<ToolButton label="Cerrar la búsqueda" icon={X} title="Cerrar" onclick={() => (finding = false)} />
			</div>
		{:else}
			<button type="button" {@attach shell.phone.current ? lens : undefined} class={['person', { glass: shell.phone.current }]} title={contact.group ? 'Info. del grupo' : 'Info. del contacto'} onclick={() => shell.show({ contacto: contact.id }, contact.id)}>
				<Face who="cliente" of={contact.id} name={contact.name} size={shell.phone.current ? 44 : 52} mood={crm.moodOf(contact.id)} />
				<span>
					<strong class="cut">{contact.name}</strong>
					<span class="quiet cut">{contact.group ? about : [contact.company, contact.channel].filter(Boolean).join(' · ')}</span>
				</span>
			</button>
			{#if shell.phone.current}
				<div class="tools glass" {@attach lens}>
					{#if !contact.group}<Answers {who} name={contact.name} onpick={(to) => crm.answers(contact.id, to)} />{/if}
					<Options label="Opciones del chat" groups={optionsOf(contact, true)} {onact}>
						{#snippet trigger()}<EllipsisVertical size={21} strokeWidth={1.75} />{/snippet}
					</Options>
				</div>
			{:else}
			{#if !contact.group}<Answers {who} name={contact.name} onpick={(to) => crm.answers(contact.id, to)} />
			{:else}<Button size="small" look="bordered" label="Quién puede preguntar" onclick={() => shell.show({ contacto: contact.id }, contact.id)} />{/if}
			{#if said.length}<ToolButton label="Buscar en la conversación" icon={Search} class="find" title="Buscar" onclick={() => onact('buscar')} />{/if}
			<Options label="Opciones del chat" groups={optionsOf(contact, true)} {onact}>
				{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}
			</Options>
			{/if}
		{/if}
	</header>

	<div class="wall" {@attach paper}>
		<Options label={over ? 'Opciones del mensaje' : 'Opciones del chat'} reacts={over && canReact ? { with: canReact, now: over.reactions?.find((one) => one.by !== 'cliente')?.emoji } : undefined} groups={over ? (reacting ? [] : messageOptions) : optionsOf(contact, true)} onact={(value) => (over ? onmessage(value, over) : onact(value))}>
			{#snippet area(props)}
				<div {...props} class="thread" bind:this={thread} oncontextmenucapture={point} onpointerdowncapture={point} onscroll={() => (far = !!thread && thread.scrollHeight - thread.scrollTop - thread.clientHeight > 160)}>
					<div class={['lines', { choosing }]} role="log" aria-label="Mensajes">
						{#if shown >= said.length}
							<button type="button" class="portrait" title={contact.group ? 'Info. del grupo' : 'Info. del contacto'} inert={choosing} onclick={() => shell.show({ contacto: contact.id }, contact.id)}>
								<Face who="cliente" of={contact.id} name={contact.name} size={shell.phone.current ? 112 : 104} />
								<strong>{contact.name}</strong>
								<span>{contact.group ? about : [contact.phone !== contact.name && contact.phone, contact.channel].filter(Boolean).join(' · ')}</span>
							</button>
						{/if}
						{#if shown < said.length}{#key shown}<div {@attach near(() => void earlier(), 400)}></div>{/key}
						{:else if crm.recalling(contact.id)}<p class="day recall" role="status">{#if way}<Face who={way.bot.id} size={20} live />{/if}Trayendo lo que se habló antes…</p>
						{:else if talk?.older && way?.link.inside}<button type="button" class="day recall" disabled={way.bot.paused} title={way.bot.paused ? `${way.bot.name} está en pausa` : undefined} onclick={() => crm.recall(contact.id)}><History size={14} strokeWidth={2} />Hay mensajes anteriores. Traerlos</button>{/if}
						{#each days as { day, runs } (day)}
							<p class="day">{day}</p>
							{#each runs as run (run[0].id)}
								{@const ours = run[0].by !== 'cliente'}
								<div class="run">
									{#each run as one, at (one.id)}
										{@const to = one.to ? byId.get(one.to) : undefined}
										<div class={['line', { ours, chosen: choosing && chosen.has(one.id) }]}>
											{#if choosing}<button type="button" class="pick" role="checkbox" aria-checked={chosen.has(one.id)} aria-label="Seleccionar: {gistOf(one)}" transition:fade={{ duration: 160 }} onclick={(event) => pick(one.id, event)}><span><Check size={14} strokeWidth={3} /></span></button>{/if}
											{#if !ours && at === run.length - 1}<span class="beside">{#if contact.group}<Face who="cliente" name={tellerOf(one)} size={28} />{:else}<Face who="cliente" of={contact.id} name={contact.name} size={28} />{/if}</span>{/if}
											<div class={['bubble', shapeOf(one), { tail: !at }]} data-said={one.id} inert={choosing} {@attach swipe(choosing || !(can.quote || toBot) ? undefined : () => onmessage('responder', one))}>
												<span class="replies" aria-hidden="true"><Reply size={16} strokeWidth={2} /></span>
												{#if contact.channel === 'Correo'}<p class="bot"><Face who={one.by} name={contact.name} size={22} />{ours ? crm.nameOf(one.by) : contact.name}</p>
												{:else if contact.group && !ours && !at}<p class="bot teller" style:--hue={hueOf(tellerOf(one))}><span class="cut">{tellerOf(one)}</span></p>
												{:else if ours && one.by !== 'yo' && !at}<p class="bot"><Face who={one.by} size={15} />{crm.nameOf(one.by)}</p>{/if}
												{#if to}
													<button type="button" class="quote" onclick={() => goTo(to.id)}>
														<strong>{to.by === 'cliente' ? tellerOf(to) : crm.nameOf(to.by)}</strong><span><Gist one={to} /></span>
													</button>
												{/if}
												{#if one.media}<MediaView {one} {contact} />{/if}
												<div class="words">{@render words(one)}<span class="meta figures"><time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time>{#if ours}{#if one.state === 'saliendo'}<span class="leaving" role="img" aria-label="Enviando" title="Enviando"><Clock size={13} strokeWidth={2} /></span>{:else if one.state}<span class="unsent" role="img" aria-label="Sin enviar"><CircleAlert size={14} strokeWidth={2} /></span>{:else}<span class="arrived" in:scale={{ start: 0.4, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260, easing: backOut }}><Ticks {one} {answered} /></span>{/if}{/if}</span></div>
												{#if canReact}<button type="button" class="react-here" aria-haspopup="menu" aria-label="Reaccionar" title="Reaccionar" onclick={menuHere}><SmilePlus size={17} strokeWidth={1.75} /></button>{/if}
												<div class="more">
													<button type="button" class="open-message" aria-haspopup="menu" aria-label="Opciones del mensaje" title="Opciones del mensaje" onclick={menuHere}><ChevronDown size={16} strokeWidth={2} /></button>
												</div>
											</div>
											{#if one.state === 'fallo' || one.state === 'duda'}
												<p class="trouble" inert={choosing}><span>{one.state === 'duda' ? 'No se sabe si salió' : 'No salió'}. {one.trouble}</span>{#if one.state === 'duda'}<button type="button" onclick={() => crm.resend(contact.id, one.id, true)}>Sí salió</button>{/if}<button type="button" onclick={() => crm.resend(contact.id, one.id)}>Enviar{one.state === 'duda' ? ' otra vez' : ''}</button></p>
											{/if}
											{#if one.reactions?.length}
												{@const ourOwn = one.reactions.find((it) => it.by !== 'cliente')}
												{@const who = one.reactions.map((it) => `${it.by === 'cliente' ? first : crm.nameOf(it.by)}: ${it.emoji}`).join(', ')}
												{#key ourOwn?.emoji}<button type="button" class="reacted" disabled={!ourOwn} aria-label="Reacciones. {who}{ourOwn ? '. Quitar la tuya' : ''}" title={ourOwn ? `${who}. Toca para quitar la tuya` : who} onclick={() => ourOwn && crm.react(contact.id, one.id, ourOwn.emoji)}>{#each new Set(one.reactions.map((it) => it.emoji)) as emoji (emoji)}<span>{emoji}</span>{/each}{#if one.reactions.length > 1}<span class="figures">{one.reactions.length}</span>{/if}</button>{/key}
											{/if}
										</div>
									{/each}
								</div>
							{/each}
						{:else}
							{#if !coming?.wanted}<p class="day none">Aún no hay mensajes. Lo primero que le digas a {first} sale por {contact.channel}.</p>{/if}
						{/each}
						{#if coming?.wanted}<p class="day recall" role="status">{way?.bot.paused ? `Lo demás que escriba llegará cuando ${way.bot.name} salga de la pausa` : `Abriendo el chat en ${contact.channel}…`}</p>
						{:else if coming?.why}<p class="day" role="status">{coming.why}</p>{/if}
						{#if busy}<p class="day busy" role="status"><Face who={busy.id} size={22} live />{busy.name}: {busy.words}…</p>{/if}
						{#if draft}<div class="draft" inert={choosing}><Proposal proposal={draft} inside /></div>{/if}
					</div>
				</div>
			{/snippet}
		</Options>
		{#if far}<button type="button" class="floating latest" aria-label="Ir a lo último" title="Ir a lo último" onclick={() => down('smooth')}><ChevronDown size={18} strokeWidth={1.75} /></button>{/if}

		<!-- Donde se escribe sigue en su sitio, debajo: al elegir, nada de lo que se ve se mueve. -->
		<div class="foot">
			{#if choosing}
				<div class="chosen-bar" role="toolbar" aria-label="Mensajes seleccionados" transition:fly={{ y: 16, ...eased(240) }}>
					<button type="button" class="act" aria-label="Dejar de seleccionar" title="Dejar de seleccionar (Esc)" onclick={() => (choosing = false)}><X size={19} strokeWidth={1.75} /></button>
					<p role="status"><strong class="figures">{chosen.size}</strong> <span>{chosen.size === 1 ? 'seleccionado' : 'seleccionados'}</span></p>
					<button type="button" class={['act', { on: whole }]} aria-pressed={whole} title={whole ? 'Quitar todos' : 'Seleccionar todos'} onclick={() => (whole ? chosen.clear() : said.forEach((one) => chosen.add(one.id)))}><ListChecks size={18} strokeWidth={1.75} /><span>Todos</span></button>
					{#each jobs as job (job.label)}<button type="button" class="act" title={job.label} disabled={!chosen.size} onclick={job.does}><job.icon size={18} strokeWidth={1.75} /><span>{job.label}</span></button>{/each}
				</div>
			{/if}
			{#snippet whom()}
				{#if helper}
					<div class="whom" role="group" aria-label="A quién le escribes">
						<button type="button" aria-pressed={!toBot} aria-label="Responder a {contact.name}" title="Le llega a {contact.name} por {contact.channel}" onclick={() => turnTo(false)}><ChannelMark channel={contact.channel} size={12} /><span class="cut">Responder{toBot || shell.phone.current ? '' : ` a ${contact.name}`}</span></button>
						<button type="button" aria-pressed={toBot} aria-label="Comentar a {helper.name}" title="{first} no lo ve" onclick={() => turnTo(true)}><Face who={helper.id} size={13} /><span class="cut">Comentar{toBot ? ` a ${helper.name}` : ''}</span></button>
					</div>
				{/if}
			{/snippet}
			<form inert={choosing} class={{ away: choosing, inner: toBot }} style:--tint={helper && tintOf(helper.look)} onsubmit={(event) => (event.preventDefault(), toBot ? comment() : send())}>
				{#if answering}
					<div class="answering">
						<p class="quote"><strong>{answering.by === 'cliente' ? tellerOf(answering) : crm.nameOf(answering.by)}</strong><span><Gist one={answering} /></span></p>
						<ToolButton label="Quitar este mensaje" icon={X} onclick={() => (answering = undefined)} />
					</div>
				{/if}
				{#if toBot && helper}<Comments bot={helper} {contact} />
				{:else if cut}
					<p class="cut-off">
						<ChannelMark channel={contact.channel} size={18} />
						<span>{way ? `Falta entrar en ${contact.channel}: lo que escribas no le llegará.` : `Ningún bot lleva ${contact.channel}: lo que escribas no le llegará.`}</span>
						<a class="lead-to" href={at(way ? `/bots/navegador?bot=${way.bot.id}&en=${contact.channel}` : '/bots')}>{way ? 'Entrar' : 'Ver los bots'}</a>
					</p>
				{/if}
				<div class={['reply-row', { tabbed: helper }]}>
					{#if toBot && helper}
						<div class="chat-entry"><Input bind:text={aside} bind:field busy={false} tabs={whom} unable={crm.typing?.room === helper.id && !crm.askedIn(helper.id) ? `${helper.name} está contestando` : undefined} onsend={() => comment()} placeholder="Coméntale algo a {helper.name}…" /><HoldNote empty={!aside.trim()} hearer="bot" onnote={(media) => comment([media])} /></div>
					{:else}
						<Options class="tool bring" label="Enviar un producto, un contacto o la ubicación" groups={sends} onact={bring}>{#snippet trigger()}<Plus size={20} strokeWidth={2} />{/snippet}</Options>
						<div class="chat-entry"><Input bind:text bind:field busy={false} out tabs={whom} {files} onattach={attach} ondetach={detach} onsend={send} placeholder="Escribe un mensaje por {contact.channel}…" />{#if can.voice}<HoldNote empty={!text.trim() && !files.length} hearer="cliente" onnote={(media) => (crm.write(contact.id, '', answering?.id, [media]), (answering = undefined))} />{/if}</div>
					{/if}
				</div>
			</form>
		</div>
	</div>
</section>

<style>
	.cut-off {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin-bottom: 0.5rem;
		padding: 0.5rem 0.75rem;
		border-radius: var(--round-md);
		background-color: var(--surface);
		font-size: 0.8125rem;
		line-height: 1.25rem;

		& > span:nth-child(2) {
			flex: 1 1 14rem;
		}
	}
	.count {
		flex: none;
		padding-inline: 0.25rem;
	}
	mark {
		border-radius: 0.125rem;
		background-color: color-mix(in oklab, var(--color-warning) 35%, transparent);
		color: inherit;

		&.now {
			background-color: var(--color-warning);
			color: light-dark(#fff, #1f1f23);
		}
	}
	/* A lo que responde un mensaje. */
	.quote {
		display: grid;
		width: 100%;
		margin-bottom: 0.25rem;
		padding: 0.3125rem 0.625rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		font-size: 0.8125rem;
		line-height: 1.1875rem;
		text-align: left;

		& strong {
			color: var(--color-good);
			font-size: 0.78125rem;
		}
		& span {
			display: -webkit-box;
			overflow: hidden;
			line-clamp: 2;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
		}
	}
	button.quote:not(:disabled) {
		cursor: pointer;
	}
	/* Las reacciones, montadas en el borde de abajo del mensaje. */
	.line:has(> .reacted) {
		margin-bottom: 1.125rem;
	}
	.reacted {
		position: absolute;
		top: calc(100% - 0.375rem);
		left: 0.5rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.125rem;
		height: 1.5rem;
		padding-inline: 0.375rem;
		border-radius: 999px;
		background-color: var(--theirs);
		box-shadow:
			0 0 0 2px var(--wall),
			0 1px 3px 1px rgb(0 0 0 / 0.16);
		color: var(--color-muted);
		font-size: 0.875rem;
		line-height: 1;
		animation: land 320ms cubic-bezier(0.22, 1, 0.36, 1);

		&:not(:disabled) {
			cursor: pointer;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		& .figures {
			margin-inline: 0.125rem;
			font-size: 0.75rem;
		}
	}
	.lines.choosing .reacted {
		pointer-events: none;
	}
	.ours .reacted {
		right: 0.5rem;
		left: auto;
	}
	@keyframes land {
		from {
			opacity: 0;
			scale: 0.4;
		}
	}
	/* Al lado del mensaje, al apuntarlo. Con el dedo se reacciona desde su menú. */
	.react-here {
		position: absolute;
		top: 50%;
		left: calc(100% + 0.5rem);
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		margin-top: -1rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--theirs) 88%, transparent);
		color: var(--color-muted);
		cursor: pointer;
		opacity: 0;
		transition: opacity 140ms var(--ease-fluid), color 140ms var(--ease-fluid);

		/* El hueco hasta él también cuenta, para no perderlo al ir. */
		&::before {
			content: '';
			position: absolute;
			inset: -0.25rem -0.25rem -0.25rem -0.75rem;
		}
		&:hover {
			color: var(--color-ink);
		}
		.bubble:hover &,
		&:focus-visible {
			opacity: 1;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		@media (hover: none) {
			display: none;
		}
	}
	.ours .react-here {
		right: calc(100% + 0.5rem);
		left: auto;

		&::before {
			inset: -0.25rem -0.75rem -0.25rem -0.25rem;
		}
	}
	/* Las opciones de un mensaje: asoman en su esquina al apuntarlo o llegar a ellas. */
	.more {
		position: absolute;
		top: 0;
		right: 0;

		& .open-message {
			display: grid;
			place-items: center;
			width: 2rem;
			height: 1.625rem;
			border-radius: 0 var(--bubble);
			background: linear-gradient(to right, transparent, var(--ground) 40%);
			color: var(--color-muted);
			cursor: pointer;
			opacity: 0;
			transition: opacity 140ms var(--ease-fluid);
		}
		& .open-message:focus-visible,
		.bubble:hover & .open-message {
			opacity: 1;
		}
		& .open-message:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.finding {
		display: contents;
	}
	/* Al deslizar un mensaje, lo que pasará al soltarlo. */
	.replies {
		position: absolute;
		top: 50%;
		right: calc(100% + 0.75rem);
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		margin-top: -1rem;
		border-radius: 50%;
		background-color: var(--theirs);
		opacity: var(--swiped, 0);
		scale: calc(0.6 + 0.4 * var(--swiped, 0));
		pointer-events: none;
	}
	.latest {
		position: absolute;
		right: 1rem;
		bottom: 5rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		color: var(--color-muted);
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.draft {
		width: min(100%, 34rem);
		margin: 0.25rem 0 0 auto;

		& :global(.offer) {
			background-color: var(--theirs);
			box-shadow: 0 1px 1px rgb(0 0 0 / 0.13);
		}
	}
	.answering {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-bottom: 0.375rem;
		padding: 0.375rem;
		border-radius: 0.875rem;
		background-color: var(--color-card);

		& .quote {
			flex: 1;
			min-width: 0;
			margin: 0;
		}
	}
	.foot {
		position: relative;
		flex: none;

		& form {
			transition: opacity 160ms var(--ease-fluid);
		}
		& form.away {
			opacity: 0;
		}
	}
	/* Lo que se hace con los elegidos: una píldora donde se escribe. */
	.chosen-bar {
		position: absolute;
		right: 0.75rem;
		bottom: var(--gutter-foot, 0.75rem);
		left: 0.75rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.125rem;
		min-height: 3.25rem;
		padding: 0.3125rem;
		border-radius: 999px;
		background-color: var(--color-card);
		box-shadow: 0 8px 24px -10px rgb(0 0 0 / 0.35);
		container-type: inline-size;

		& p {
			flex: 1;
			min-width: 0;
			padding-inline: 0.25rem;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		& strong {
			font-weight: 600;
		}
	}
	.act {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		min-width: 2.625rem;
		height: 2.625rem;
		padding-inline: 0.75rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover:not(:disabled) {
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		}
		&.on {
			color: var(--color-good);
		}
		&:disabled {
			cursor: default;
			opacity: 0.4;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	@container (width < 34rem) {
		.act span,
		.chosen-bar p span {
			display: none;
		}
		.act {
			padding-inline: 0;
		}
	}
	@media (hover: none) {
		.latest {
			bottom: 5.5rem;
		}
	}
</style>
