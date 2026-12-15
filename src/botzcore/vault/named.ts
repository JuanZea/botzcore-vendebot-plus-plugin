// Los límites y los nombres reservados coinciden con botzcore/engine/src/vault/mod.rs para evitar cambios que el motor rechaza.
export const nameLength = 128;
export const noteLength = 300;
export const valueBytes = 32 * 1024;

export const named = (name: string): boolean => name.length <= nameLength && /^[A-Za-z_]/.test(name) && !/[^A-Za-z0-9_]/.test(name);

const reserved = new Set(
	'PATH HOME SHELL USER LOGNAME PWD OLDPWD CDPATH ENV IFS PS1 PS2 PS3 PS4 PROMPT_COMMAND GLOBIGNORE SHELLOPTS ZDOTDIR TMPDIR TMP TEMP TERM LANG NODE_OPTIONS NODE_PATH NODE_EXTRA_CA_CERTS NODE_TLS_REJECT_UNAUTHORIZED PYTHONPATH PYTHONSTARTUP PYTHONHOME PERL5OPT PERL5LIB RUBYOPT RUBYLIB GIT_SSH GIT_SSH_COMMAND GIT_ASKPASS SSH_ASKPASS GIT_EXEC_PATH GIT_CONFIG_GLOBAL GIT_CONFIG_SYSTEM GIT_DIR GIT_WORK_TREE SSL_CERT_FILE SSL_CERT_DIR REQUESTS_CA_BUNDLE CURL_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY USERPROFILE APPDATA LOCALAPPDATA SYSTEMROOT COMSPEC PATHEXT NO_COLOR HELD GH_CONFIG_DIR'.split(' ')
);
const reservedStarts = ['ANTHROPIC_', 'CLAUDE_', 'OPENAI_', 'CODEX_', 'COPILOT_', 'BOTZCORE_', 'LD_', 'DYLD_', 'BASH_', 'MCP_', 'XDG_', 'LC_'];

export function givable(name: string): boolean {
	const upper = name.toUpperCase();
	return named(name) && !reserved.has(upper) && !reservedStarts.some((start) => upper.startsWith(start));
}

export const reservedName = 'Este nombre está reservado y no se puede prestar a un bot.';
