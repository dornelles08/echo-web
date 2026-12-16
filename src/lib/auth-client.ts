import { createAuthClient } from "better-auth/react";

import { AUTH_BASE_PATH, AUTH_BASE_URL } from "./api";

export const authClient = createAuthClient({
	// AUTH_BASE_URL já vem resolvido por deriveApiUrls (api.ts): nunca relativo
	// (o BetterAuth lança erro) e o basePath anexa "/api/auth" só sobre origem
	// pura — sob o subpath do homelab vira "/echo/api/auth".
	baseURL: AUTH_BASE_URL || undefined,
	basePath: AUTH_BASE_PATH,
});

export const { signIn, signUp, signOut, useSession } = authClient;
