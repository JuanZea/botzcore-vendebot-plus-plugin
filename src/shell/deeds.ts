import type { Deed, Step } from './heart.svelte';

// Lo que un bot fue haciendo en un turno, dicho como lo dice botzcore (app/src/ui/chat/activity.ts, que aún no da a los plugins).

const names: Record<string, string> = {
	thinking: 'Pensando', execute: 'Usando la terminal', read: 'Leyendo un archivo', edit: 'Editando un archivo', search: 'Buscando', image: 'Generando una imagen', tool: 'Usando una herramienta',
	skill: 'Consultando una skill', skillproposal: 'Proponiendo una skill', memory: 'Consultando su memoria', details: 'Leyendo detalles', history: 'Buscando en el historial', source: 'Leyendo un mensaje',
	peers: 'Buscando especialistas', consult: 'Escribiendo a otro bot', propose: 'Proponiendo un recuerdo', pending: 'Revisando sus propuestas', revise: 'Corrigiendo una propuesta', withdraw: 'Retirando una propuesta',
	saved: 'Guardó un recuerdo', unsaved: 'No cabía en su memoria', updated: 'Actualizó su memoria', react: 'Reaccionando', seen: 'Lo vio', listen: 'Escuchando un audio', writing: 'Escribiendo la respuesta', stopped: 'Interrumpido', failed: 'No se pudo completar'
};
/** Un motor más nuevo puede hacer algo que aquí no se conoce: será alguna herramienta. */
export const stepOf = (step: Step): string => (step.desktop ? (step.desktop.pc ? 'Usando el PC real' : 'Usando su escritorio') : (names[step.kind] ?? names.tool!));

const number = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
export function lasted(ms: number): string {
	if (ms < 100) return 'un instante';
	if (ms < 60_000) return `${number.format(ms / 1000)} s`;
	const all = Math.round(ms / 1000);
	return `${Math.floor(all / 60)} min${all % 60 ? ` ${all % 60} s` : ''}`;
}
/** Dónde trabajó, si fue en algún sitio que se ve. */
export const placeIn = (deed: Deed): string | undefined => {
	const desktop = deed.steps?.findLast((one) => one.desktop)?.desktop;
	return desktop ? (desktop.pc ? 'PC real' : 'Escritorio') : undefined;
};
/** Con qué gesto se le ve hacerlo. */
export const moodIn = (step?: Step) => (!step ? 'thinking' : step.desktop || ['execute', 'edit', 'image', 'tool'].includes(step.kind) ? 'handling' : ['search', 'history', 'peers'].includes(step.kind) ? 'searching' : step.kind === 'writing' ? 'talking' : step.kind === 'consult' ? 'conferring' : ['read', 'memory', 'details', 'source', 'skill', 'listen'].includes(step.kind) ? 'recalling' : 'thinking') as 'thinking' | 'handling' | 'searching' | 'talking' | 'conferring' | 'recalling';
