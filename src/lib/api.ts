import axios, { type AxiosError } from "axios";

import { getApiErrorMessage } from "./api-error";
import { BASE_PATH } from "./base";
import { getOrCreateTraceId, logError } from "./logger";

export * from "./api-error";

export interface ApiUrls {
	/** Base do Axios (sempre com o prefixo de API resolvido). */
	apiBaseUrl: string;
	/** Base do authClient (BetterAuth). */
	authBaseUrl: string;
	/** basePath do authClient. */
	authBasePath: string;
}

/**
 * Deriva as bases de API (Axios) e de auth (BetterAuth) de forma consistente.
 *
 * - Same-origin (padrão): `envUrl` ausente/relativa → Axios em
 *   `<basePath>/api` e auth na origem atual com `basePath` `<basePath>/api/auth`
 *   (o client anexa o basePath à origem). Vale para `pnpm dev` (proxy do Vite),
 *   docker nativo via nginx do homelab e qualquer proxy reverso que monte a
 *   API sob `<basePath>/api`.
 * - Absoluto (escape hatch p/ dev Docker sem proxy): `VITE_API_URL`
 *   `http(s)://…` com/sem sufixos `/api` ou `/api/auth` é normalizado para os
 *   dois destinos. O authClient NUNCA recebe URL relativa (o BetterAuth lança
 *   erro) nem terminada só em `/api` (ele não anexa `/auth` se já houver path).
 */
export function deriveApiUrls(
	envUrl: string | undefined,
	basePath: string,
	origin: string,
): ApiUrls {
	const raw = envUrl?.trim().replace(/\/+$/, "");

	if (raw && /^https?:\/\//i.test(raw)) {
		if (raw.endsWith("/api/auth")) {
			return {
				apiBaseUrl: raw.slice(0, -"/auth".length),
				authBaseUrl: raw,
				authBasePath: "/api/auth",
			};
		}
		if (raw.endsWith("/api")) {
			return {
				apiBaseUrl: raw,
				authBaseUrl: `${raw}/auth`,
				authBasePath: "/api/auth",
			};
		}
		return {
			apiBaseUrl: `${raw}/api`,
			authBaseUrl: raw,
			authBasePath: "/api/auth",
		};
	}

	return {
		apiBaseUrl: `${basePath}/api`,
		authBaseUrl: origin,
		authBasePath: `${basePath}/api/auth`,
	};
}

const derivedUrls = deriveApiUrls(
	import.meta.env.VITE_API_URL,
	BASE_PATH,
	typeof window !== "undefined" ? window.location.origin : "",
);

/** Base do Axios (relativa same-origin por padrão; absoluta no escape hatch). */
export const API_BASE_URL = derivedUrls.apiBaseUrl;

/** Base do authClient (BetterAuth). */
export const AUTH_BASE_URL = derivedUrls.authBaseUrl;

/** basePath do authClient (BetterAuth). */
export const AUTH_BASE_PATH = derivedUrls.authBasePath;

/** @deprecated use `API_BASE_URL` (Axios) ou `AUTH_BASE_URL` (BetterAuth). */
export const API_URL = API_BASE_URL;

export const api = axios.create({
	baseURL: API_BASE_URL,
	withCredentials: true,
	headers: {
		"Content-Type": "application/json",
	},
});

// --- Request interceptor: injeta X-Trace-ID em toda chamada à API ---
api.interceptors.request.use((config) => {
	const traceId = getOrCreateTraceId();
	config.headers["X-Trace-ID"] = traceId;
	return config;
});

// --- Response interceptor: captura traceId da resposta e loga erros ---
api.interceptors.response.use(
	(response) => {
		const traceId = response.headers["x-trace-id"] as string | undefined;
		if (traceId) {
			sessionStorage.setItem("echo_trace_id", traceId);
		}
		return response;
	},
	async (error: AxiosError) => {
		const apiMessage = getApiErrorMessage(error);
		if (apiMessage && error.message !== apiMessage) {
			error.message = apiMessage;
		}

		// Log de erro de API no Loki/Sentry com contexto da requisição
		if (error.config) {
			await logError(error, {
				url: error.config.url,
				method: error.config.method,
				status: error.response?.status,
			});
		} else {
			await logError(error);
		}

		return Promise.reject(error);
	},
);
