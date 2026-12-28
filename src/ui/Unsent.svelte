<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import X from '@lucide/svelte/icons/x';
	import { slide } from 'svelte/transition';
	import { eased } from '@botzcore/ui/look';
	import { ToolButton } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { heart } from '../shell/heart.svelte';
	import { outbox } from '../shell/outbox.svelte';
	import Face from './Face.svelte';

	// Lo que se le contestó a un bot y no salió: donde se contesta, para que no pase por enviado.
	const all = $derived(outbox.stuck.filter((one) => crm.bot(one.bot)));
	/** Los que tienen parado lo que se les dijo: hasta que alguien lo reanude no lo leen. */
	const parked = $derived(crm.data.bots.flatMap(({ id }) => { const chat = heart.chat(id); return outbox.parked(id, chat) ? [{ bot: id, many: chat!.queued!.length, first: chat!.queued![0]!.text }] : []; }));
</script>

{#if all.length || parked.length}
	<ul class="sheet" transition:slide={eased(200)}>
		{#each all as one (one.id)}
			<li transition:slide={eased(200)}>
				<Face who={one.bot} size={28} />
				<div>
					<small class={{ wrong: one.state !== 'waiting' }} title={one.why}>{one.state === 'waiting' ? 'Sale al volver la conexión' : one.state === 'doubt' ? 'No se sabe si llegó' : 'No se envió'}</small>
					<span class="cut">{one.text}</span>
				</div>
				{#if one.state !== 'waiting'}<ToolButton label="Enviar otra vez" icon={RotateCw} onclick={() => outbox.again(one.id)} />{/if}
				<ToolButton label="Quitar" icon={X} onclick={() => (outbox.drop(one.id), pending.reopen(one.pend))} />
			</li>
		{/each}
		{#each parked as one (one.bot)}
			<li transition:slide={eased(200)}>
				<Face who={one.bot} size={28} />
				<div>
					<small>{one.many === 1 ? 'Un mensaje en pausa' : `${one.many} mensajes en pausa`}</small>
					<span class="cut">{one.first}</span>
				</div>
				<ToolButton label="Enviar ahora" icon={Play} onclick={() => void outbox.resume(one.bot, one.bot).catch((wrong) => pending.tell(wrong.message))} />
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		flex: none;
		width: 100%;
		margin-bottom: 0.75rem;
		padding: 0.25rem 0.5rem 0.25rem 0.75rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 3.25rem;
	}
	div {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
	}
	small {
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1rem;
	}
	.wrong {
		color: var(--color-problem);
	}
</style>
