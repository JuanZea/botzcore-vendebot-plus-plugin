<script lang="ts">
	import { Meter } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import { harnessName } from '../providers/provided.ts';
	import type { Body } from '../../kit.ts';
	import type { Limit } from '../../shell/botzcore.d.ts';
	import { count, limitName, resetOf, share, valid } from './usage.ts';

	let { body, revision }: { body: Body; revision: number } = $props();
	const go = getGo();
	let open = $state(false);
	let limits = $state.raw<Limit[]>();
	let problem = $state(false);

	$effect(() => {
		if (!open) return;
		const account = body.id;
		void revision;
		let active = true;
		limits = undefined;
		problem = false;
		void go.machine.allowance(account).then(
			(got) => { if (active) limits = got.filter((limit) => valid(limit.used)); },
			() => { if (active) problem = true; }
		);
		return () => { active = false; };
	});
</script>

<details bind:open>
	<summary class="cursor-pointer wrap-anywhere">
		<span class="font-medium">{body.name}</span>
		<span class="ml-1 text-xs text-muted">{harnessName[body.harness]}</span>
	</summary>
	{#if limits?.length}
		<ul class="mt-3 grid gap-3">
			{#each limits as limit}
				{@const name = limitName(limit.name)}
				{@const resets = resetOf(limit)}
				<li class="grid min-w-0 gap-1">
					<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
						<span class="wrap-anywhere">{name}</span>
						<span class="tabular-nums">{share(limit.used)} usado</span>
					</div>
					<Meter value={Math.min(1, limit.used)} label={name} toned />
					{#if (valid(limit.taken) && valid(limit.whole)) || resets}
						<div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
							{#if valid(limit.taken) && valid(limit.whole)}<span>{count(limit.taken)} de {count(limit.whole)}</span>{/if}
							{#if resets}<span class="wrap-anywhere">Se renueva {resets}</span>{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if problem}
		<p class="mt-2 text-xs text-muted">No se pudieron consultar los límites de esta cuenta.</p>
	{:else if limits}
		<p class="mt-2 text-xs text-muted">Esta cuenta no informó límites.</p>
	{:else}
		<p class="mt-2 text-xs text-muted" role="status">Consultando los límites…</p>
	{/if}
</details>
