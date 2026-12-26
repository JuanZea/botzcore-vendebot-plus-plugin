import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';
import { inherit } from './scripts/hereda.ts';
import { packed, withoutCode } from './scripts/ligero.ts';

// La parte de página del plugin: un solo módulo (built/ui.js) con todo dentro, también sus estilos, sus letras y sus dibujos.
// Lo que se publica lo hace con él el CLI de botzcore (`botzcore plugin pack`, a dist/).

/** La librería se reparte entera desde una sola puerta y no dice que se puede partir: sin esto iría también lo que no se usa. */
const onlyUsed: Plugin = {
	name: 'botzcore-ui-solo-lo-usado',
	transform: { filter: { id: /@botzcore[\\/]ui[\\/].*\.(js|svelte)$/ }, handler: () => ({ moduleSideEffects: false }) }
};
/** Los estilos, dentro del módulo: los pone en la página al abrirse y los quita al irse (src/ui.ts). */
const within: Plugin = {
	name: 'plus-estilos-dentro',
	enforce: 'post',
	generateBundle(_, bundle) {
		let css = '';
		for (const [name, one] of Object.entries(bundle)) {
			if (one.type !== 'asset' || !name.endsWith('.css')) continue;
			css += typeof one.source === 'string' ? one.source : new TextDecoder().decode(one.source);
			delete bundle[name];
		}
		for (const one of Object.values(bundle)) if (one.type === 'chunk') one.code = one.code.replace(/["'`]__ESTILOS_DE_PLUS__["'`]/, () => JSON.stringify(css));
	}
};

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

inherit({ look: 'node_modules/@botzcore/ui', to: 'src/styles/heredado.css', host: false, retint: '.plus :is(main, dialog, .mini, .ours .bubble)' });

export default defineConfig({
	define: { 'process.env.NODE_ENV': JSON.stringify('production') },
	resolve: {
		alias: { '$app/state': here('./src/shell/app/state.ts'), '$app/navigation': here('./src/shell/app/navigation.ts') },
		dedupe: ['svelte', '@ark-ui/svelte', '@lucide/svelte']
	},
	plugins: [withoutCode, onlyUsed, tailwindcss(), svelte({ compilerOptions: { runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true) } }), within, ...(process.env.SUELTO ? [] : [packed(['page'])])],
	build: {
		target: 'es2023',
		cssTarget: ['chrome131', 'safari18', 'firefox128'],
		outDir: 'built',
		emptyOutDir: true,
		cssCodeSplit: false,
		lib: { entry: 'src/ui.ts', formats: ['es'], fileName: () => 'ui.js', cssFileName: 'ui' },
		rolldownOptions: { output: { codeSplitting: false } }
	}
});
