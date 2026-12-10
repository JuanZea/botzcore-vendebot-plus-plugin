<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { follow, getGo } from '#lib/go.ts';

	// Un enlace a otra sección de Vendebot Plus.
	let { to, children, onclick, ...rest }: Omit<HTMLAnchorAttributes, 'href'> & { to: string; children: Snippet } = $props();
	const go = getGo();
</script>

<a
	href={go.href(to)}
	onclick={(event) => {
		onclick?.(event as never);
		follow(go, to)(event);
	}}
	{...rest}>{@render children()}</a
>
