/**
 * Base path da aplicação: `""` quando servido na raiz (dev local) ou `"/echo"`
 * quando atrás do proxy reverso do homelab (https://homelab…/echo).
 *
 * Fonte: `VITE_BASE_PATH` (explícita, definida em build/dev via env ou
 * build-arg do Docker). `BASE_URL` é só fallback — ele NÃO vem de `.env`:
 * é injetado pelo Vite a partir da opção `base` do vite.config.ts, e pode
 * não refletir o ambiente em contextos como o Vitest.
 */
export function normalizeBasePath(base: string | undefined): string {
	const trimmed = (base ?? "/").replace(/^\/+/, "").replace(/\/+$/, "");
	return trimmed ? `/${trimmed}` : "";
}

export const BASE_PATH = normalizeBasePath(
	import.meta.env.VITE_BASE_PATH ?? import.meta.env.BASE_URL,
);

/** Prefixa um caminho absoluto com o base path (`/sign-in` → `/echo/sign-in`). */
export function withBase(path: string): string {
	const normalized = path.startsWith("/") ? path : `/${path}`;
	return `${BASE_PATH}${normalized}`;
}

/** URL absoluta (origem + base path) para redirects externos (Stripe, OAuth). */
export function appUrl(path: string): string {
	return `${window.location.origin}${withBase(path)}`;
}
