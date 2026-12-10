import { spawn, spawnSync } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { join, resolve } from 'node:path';

// Para trabajar en él: Vite lo compila cada vez que cambia algo (built/ui.js), el CLI de botzcore lo empaqueta como
// se publica (`botzcore plugin pack`: dist/, con su plugin.json) y aquí se sirve dist/ en este equipo. Ese enlace
// (http://localhost:<puerto>) se añade una vez en Vendebot, en Ajustes → «Plugins», y se enciende: la nube local de
// botzcore acepta http solo para la propia máquina, y vuelve a leer el enlace cada medio minuto.
//
// No se usa `botzcore plugin dev`: vigila la carpeta entera y en Windows no reconoce su propio dist/ (lo compara con
// «/» y aquí las rutas llevan «\»), así que se empaqueta a sí mismo sin parar.
//
//   PORT=<puerto>   dónde se sirve, si no es el 47220

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 47220);
const bun = process.execPath;
const built = join(root, 'built');
const dist = join(root, 'dist');

/** Lo empaqueta como se publica, de lo que Vite dejó compilado. */
function pack() {
	const packed = spawnSync(bun, ['x', 'botzcore', 'plugin', 'pack'], { cwd: root, encoding: 'utf8' });
	console.log(`${new Date().toLocaleTimeString()} ${(packed.stdout || packed.stderr).trim()}`);
}

// Una vez antes de servir, para que haya qué empaquetar desde el principio.
const first = spawnSync(bun, ['x', 'vite', 'build'], { cwd: root, stdio: 'inherit' });
if (first.status !== 0) process.exit(first.status ?? 1);
pack();

const building = spawn(bun, ['x', 'vite', 'build', '--watch'], { cwd: root, stdio: 'inherit' });
building.on('exit', (code) => process.exit(code ?? 1));

// Cada ui.js nuevo de Vite, empaquetado: una vez por compilación, aunque el archivo se escriba a trozos.
let waiting: ReturnType<typeof setTimeout> | undefined;
watch(built, (_, name) => {
	if (name !== 'ui.js') return;
	clearTimeout(waiting);
	waiting = setTimeout(() => existsSync(join(built, 'ui.js')) && pack(), 300);
});

Bun.serve({
	port,
	hostname: '127.0.0.1',
	async fetch(request) {
		const name = new URL(request.url).pathname.replace(/^\/+/, '');
		const headers = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
		const file = Bun.file(join(dist, name));
		// Solo lo publicado, que es plano: nada fuera de dist/.
		if (!/^[\w.-]+$/.test(name) || !(await file.exists())) return new Response(null, { status: 404, headers });
		return new Response(file, { headers });
	}
});
console.log(`Vendebot Plus en http://localhost:${port}`);
