import type { Component } from 'svelte';

/** Algo que se puede elegir en un menú. */
export type Option = { value: string; label: string; icon: Component<{ size?: number; strokeWidth?: number }>; danger?: boolean };
