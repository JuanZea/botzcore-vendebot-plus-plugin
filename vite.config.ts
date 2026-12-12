import tailwindcss from '@tailwindcss/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

// The plugin's part for the page: one ES module (built/ui.js), with everything it needs inside, its styles too, which
// it puts in a shadow root of its own (src/ui.ts). What is published is made from it by botzcore's CLI (ui.ts, at the
// root: `botzcore plugin pack`, into dist/).

/**
 * Lo que las piezas de botzcore (@botzcore/ui, y Ark UI bajo ellas) abren encima de todo —menús, consejos, el visor de
 * un archivo o de un bloque de código— lo ponen en `document.body`: fuera de la sombra de Vendebot Plus, donde no
 * llegan sus estilos. Aquí se pone dentro, en el sitio que deja src/ui.ts (`__vendebotPlusAtop`).
 */
const atop = (): Plugin => {
	const into = /[\\/]node_modules[\\/](@ark-ui[\\/]svelte[\\/].*[\\/]portal\.svelte|@botzcore[\\/]ui[\\/]input[\\/](field\.js|Whole\.svelte))$/;
	return {
		name: 'vendebot-plus-atop',
		enforce: 'pre',
		transform(code, id) {
			if (!into.test(id.split('?')[0])) return;
			return code.replace(/globalThis\.document\?\.body|document\.body/g, '(globalThis.__vendebotPlusAtop ?? document.body)');
		}
	};
};

export default defineConfig({
	// En modo librería Vite no lo pone, y algunas dependencias (xyflow) lo leen.
	define: { 'process.env.NODE_ENV': JSON.stringify('production') },
	plugins: [
		atop(),
		// La optimización de Tailwind convierte light-dark() en variables de :root, que no llegan a una raíz en sombra.
		tailwindcss({ optimize: false }),
		svelte({
			compilerOptions: {
				css: 'injected',
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			}
		})
	],
	build: {
		target: 'es2023',
		cssTarget: ['chrome131', 'safari18', 'firefox120'],
		outDir: 'built',
		emptyOutDir: true,
		lib: { entry: 'src/ui.ts', formats: ['es'], fileName: () => 'ui.js' },
		rolldownOptions: { output: { codeSplitting: false } }
	}
});
