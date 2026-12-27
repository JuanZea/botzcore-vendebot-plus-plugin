<script lang="ts">
	import { ago, Button } from '@botzcore/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { crm, type Unopened } from '../crm/crm.svelte';
	import { hour } from '../crm/said';
	import { goto } from '$app/navigation';
	import { carries } from '../crm/types';
	import { at } from '../shell/route.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { shell } from './shell.svelte';
	import { paper } from './paper';

	// Un grupo en el que escribieron, sin abrir: se ve lo último que se dijo. Donde se pueden llevar, la persona dice si entra.
	let { one }: { one: Unopened } = $props();
</script>

<section class="talking" data-channel={one.channel} aria-label="Grupo {one.name}">
	<header>
		<a {@attach shell.phone.current ? lens : undefined} class={['back', shell.phone.current ? 'round' : 'tool']} href={at('/conversaciones')} aria-label="Volver a las conversaciones" onclick={(event) => shell.back(event)}><ChevronLeft size={shell.phone.current ? 24 : 18} strokeWidth={1.75} /></a>
		<div class={['person', { glass: shell.phone.current }]}>
			<Face who="cliente" name={one.name} size={shell.phone.current ? 36 : 40} />
			<span><strong class="cut">{one.name}</strong><span class="quiet cut">Grupo · {one.channel}</span></span>
		</div>
	</header>
	<div class="wall" {@attach paper}>
		<div class="thread">
			<div class="lines" role="log" aria-label="Lo último que se dijo">
				{#if one.at}<p class="day">{ago(one.at, crm.now)}</p>{/if}
				{#if one.said}<div class="run"><div class="line"><div class="bubble tail"><div class="words">{one.said}{#if one.at}<span class="meta figures"><time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time></span>{/if}</div></div></div></div>{/if}
			</div>
		</div>
		<div class="fetch">
			{#if carries(one.channel).groups}
				<p>Es un grupo. Si lo traes, podrás leerlo y escribir en él desde aquí, y tus bots podrán preguntar a los encargados si tú los dejas. {one.channel} lo marcará como leído.</p>
				<Button size="small" look="primary" label="Traer el grupo" onclick={() => void goto(`/conversaciones?con=${crm.startWith(one)}`, { reset: false })} />
			{:else}<p>Es un grupo. Por {one.channel}, Plus solo lleva chats con una persona: contesta desde allí.</p>{/if}
			<Button size="small" look="bordered" label="No mostrarlo más" onclick={() => crm.ignore(one.bot, one.channel, one.name)} />
		</div>
	</div>
</section>

<style>
	.person {
		cursor: default;
	}
	.fetch {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		margin: 0.25rem 0.75rem max(0.75rem, var(--gutter-foot, 0px));
		padding: 0.875rem 1rem;
		border-radius: 1.125rem;
		background-color: var(--color-card);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: center;
		text-wrap: pretty;

		& p {
			max-width: 32rem;
		}
	}
</style>
