// Lo que se le pide a la puerta de botzcore desde la página de Vendebot, en su misma dirección: su worker lo pasa a
// botzcore y devuelve lo que botzcore diga. Aquí, salir.

/** Sale: la sesión termina en botzcore y en cada una de sus apps, y la página va a donde se entra. */
export async function leave(): Promise<void> {
	const response = await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
	if (!response?.ok) throw new Error('No se pudo salir. Prueba de nuevo.');
	location.assign('/');
}

/** Quién entró, como lo dice la puerta de botzcore: con qué entra, y si este botzcore es suyo. Nadie, donde no lo dice. */
export async function who(): Promise<{ email: string; owner: boolean } | undefined> {
	const response = await fetch('/door/account', { cache: 'no-store' }).catch(() => null);
	if (!response?.ok || !response.headers.get('content-type')?.includes('application/json')) return undefined;
	return (await response.json()) as { email: string; owner: boolean };
}
