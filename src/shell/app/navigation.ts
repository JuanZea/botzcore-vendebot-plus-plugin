import { onMount } from 'svelte';
import { route, type Move } from '../route.svelte.ts';

// Lo de `$app/navigation` que usan las pantallas, sobre la dirección que lleva Plus.

/** `reset` no hace nada aquí: cada pantalla lleva su propio desplazamiento. */
export const goto = (to: string | URL, _how?: { reset?: boolean }): Promise<void> => route.go(to);
export const onNavigate = (hears: (move: Move) => void | Promise<void>) => onMount(() => (route.before.add(hears), () => void route.before.delete(hears)));
export const afterNavigate = (hears: (move: Move) => void) => onMount(() => (route.after.add(hears), () => void route.after.delete(hears)));
