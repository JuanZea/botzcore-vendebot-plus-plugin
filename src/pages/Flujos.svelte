<script lang="ts">
	import { Button } from '@botzcore/ui';
	import { SvelteFlow, Background, Controls, MiniMap, type Node, type Edge } from '@xyflow/svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Play from '@lucide/svelte/icons/play';
	import FlowNode from '#lib/components/FlowNode.svelte';
	import Status from '#lib/components/Status.svelte';
	import { flows } from '#lib/data.ts';

	let selected = $state(flows[0].id);
	const nodeTypes = { step: FlowNode };

	// Flujo de ejemplo: del primer mensaje al pedido, o a una persona si hace falta.
	let nodes = $state.raw<Node[]>([
		{ id: '1', type: 'step', position: { x: 260, y: 0 }, data: { kind: 'trigger', title: 'Mensaje entrante', detail: 'WhatsApp · cualquier texto' } },
		{ id: '2', type: 'step', position: { x: 260, y: 120 }, data: { kind: 'message', title: 'Saludo y menú', detail: '«¡Hola! ¿Qué estás buscando hoy?»' } },
		{ id: '3', type: 'step', position: { x: 260, y: 250 }, data: { kind: 'condition', title: '¿Pregunta por un producto?', detail: 'IA detecta intención de compra' } },
		{ id: '4', type: 'step', position: { x: 60, y: 390 }, data: { kind: 'message', title: 'Mostrar catálogo', detail: 'Productos publicados con precio' } },
		{ id: '5', type: 'step', position: { x: 460, y: 390 }, data: { kind: 'human', title: 'Pasar a una persona', detail: 'Marca «Te necesita» y pausa el bot' } },
		{ id: '6', type: 'step', position: { x: 60, y: 520 }, data: { kind: 'order', title: 'Crear pedido', detail: 'Toma datos de envío y link de pago' } },
		{ id: '7', type: 'step', position: { x: 60, y: 650 }, data: { kind: 'wait', title: 'Esperar pago 2 h', detail: 'Si no paga → recordatorio' } }
	]);

	let edges = $state.raw<Edge[]>([
		{ id: 'e1-2', source: '1', target: '2' },
		{ id: 'e2-3', source: '2', target: '3' },
		{ id: 'e3-4', source: '3', target: '4', label: 'Sí' },
		{ id: 'e3-5', source: '3', target: '5', label: 'No' },
		{ id: 'e4-6', source: '4', target: '6', animated: true },
		{ id: 'e6-7', source: '6', target: '7' }
	]);
</script>

<div class="grid h-full lg:grid-cols-[18rem_1fr]">
	<aside class="flex min-h-0 flex-col border-line lg:border-r">
		<div class="flex items-center justify-between p-3">
			<h2 class="font-semibold">Flujos</h2>
			<Button look="primary" icon={Plus} label="Nuevo" class="h-7 px-2 text-xs" />
		</div>
		<ul class="flex flex-col gap-1 px-2 pb-2">
			{#each flows as f (f.id)}
				<li>
					<button
						onclick={() => (selected = f.id)}
						class={['flex w-full flex-col gap-1 rounded-[var(--round-md)] p-2.5 text-left', selected === f.id ? 'bg-card shadow-[0_0_0_1px_var(--color-line)]' : 'hover:bg-line']}
					>
						<div class="flex items-center justify-between gap-2">
							<span class="truncate font-medium">{f.name}</span>
							<Status status={f.status} />
						</div>
						<span class="text-xs text-muted">{f.trigger}</span>
						<span class="text-xs text-muted">{f.runs.toLocaleString('es-CO')} ejecuciones · {f.updated}</span>
					</button>
				</li>
			{/each}
		</ul>
	</aside>

	<section class="flex min-h-[32rem] flex-col">
		<header class="flex items-center gap-2 border-b border-line px-4 py-2.5">
			<p class="flex-1 font-medium">{flows.find((f) => f.id === selected)?.name}</p>
			<Button look="bordered" icon={Play} label="Probar" />
			<Button look="primary" label="Publicar" />
		</header>
		<div class="min-h-0 flex-1">
			<SvelteFlow bind:nodes bind:edges {nodeTypes} fitView proOptions={{ hideAttribution: true }}>
				<Background gap={20} />
				<Controls />
				<MiniMap class="hidden md:block" />
			</SvelteFlow>
		</div>
	</section>
</div>
