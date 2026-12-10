<script lang="ts">
	import { Handle, Position, type NodeProps } from '@xyflow/svelte';
	import Zap from '@lucide/svelte/icons/zap';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import ShoppingBag from '@lucide/svelte/icons/shopping-bag';
	import Hand from '@lucide/svelte/icons/hand';
	import Clock from '@lucide/svelte/icons/clock';

	export type Kind = 'trigger' | 'message' | 'condition' | 'order' | 'human' | 'wait';

	let { data }: NodeProps & { data: { kind: Kind; title: string; detail?: string } } = $props();

	const meta = {
		trigger: { icon: Zap, label: 'Disparador', tone: 'text-warn bg-warn-soft' },
		message: { icon: MessageCircle, label: 'Mensaje', tone: 'text-link bg-line' },
		condition: { icon: GitBranch, label: 'Condición', tone: 'text-ink bg-line' },
		order: { icon: ShoppingBag, label: 'Acción', tone: 'text-accent bg-accent-soft' },
		human: { icon: Hand, label: 'Pasar a persona', tone: 'text-problem bg-line' },
		wait: { icon: Clock, label: 'Esperar', tone: 'text-muted bg-line' }
	} as const;
	const m = $derived(meta[data.kind]);
</script>

{#if data.kind !== 'trigger'}<Handle type="target" position={Position.Top} />{/if}
<div class="flex w-56 items-start gap-2.5 p-2.5 text-left">
	<span class="grid size-8 shrink-0 place-items-center rounded-[var(--round-md)] {m.tone}"><m.icon class="size-4" /></span>
	<div class="min-w-0">
		<p class="text-[0.65rem] font-medium tracking-wide text-muted uppercase">{m.label}</p>
		<p class="font-medium leading-snug">{data.title}</p>
		{#if data.detail}<p class="mt-0.5 text-xs text-muted">{data.detail}</p>{/if}
	</div>
</div>
<Handle type="source" position={Position.Bottom} />
