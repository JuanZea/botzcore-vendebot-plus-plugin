<script lang="ts">
	import type { SVGAttributes } from 'svelte/elements';

	// El símbolo de VendeBot: una cabeza de bot con una V por sonrisa, plano y del color actual.
	let props: SVGAttributes<SVGSVGElement> = $props();
</script>

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" {...props}>
	<path
		fill="currentColor"
		fill-rule="evenodd"
		d="M32 2a4 4 0 0 1 2 7.46V14h12c6.63 0 12 5.37 12 12v22c0 6.63-5.37 12-12 12H18C11.37 60 6 54.63 6 48V26c0-6.63 5.37-12 12-12h12V9.46A4 4 0 0 1 32 2ZM22 28a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm20 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM21.6 42.2a2 2 0 0 0-.8 2.7l.1.2C23 48.6 27.2 51 32 51s9-2.4 11.1-5.9l.1-.2a2 2 0 0 0-3.5-1.9C38.3 45.4 35.4 47 32 47s-6.3-1.6-7.7-4l-.1-.1a2 2 0 0 0-2.6-.7Z"
	/>
</svg>
