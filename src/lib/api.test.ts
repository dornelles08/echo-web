import { describe, expect, it } from "vitest";

import { deriveApiUrls } from "./api";
import { normalizeBasePath, withBase } from "./base";

const ORIGIN = "https://homelab.example.net";

describe("deriveApiUrls (same-origin)", () => {
	it("na raiz (dev local): axios /api e auth origin + /api/auth", () => {
		expect(deriveApiUrls(undefined, "", "http://localhost:3000")).toEqual({
			apiBaseUrl: "/api",
			authBaseUrl: "http://localhost:3000",
			authBasePath: "/api/auth",
		});
	});

	it("sob subpath (homelab /echo): axios /echo/api e auth origin + /echo/api/auth", () => {
		expect(deriveApiUrls(undefined, "/echo", ORIGIN)).toEqual({
			apiBaseUrl: "/echo/api",
			authBaseUrl: ORIGIN,
			authBasePath: "/echo/api/auth",
		});
	});

	it("ignora VITE_API_URL relativa (mesmo-origin é derivado do basePath)", () => {
		expect(deriveApiUrls("/echo/api", "/echo", ORIGIN).apiBaseUrl).toBe(
			"/echo/api",
		);
		expect(
			deriveApiUrls("http://localhost:3333/", "", "http://localhost:3000"),
		).toEqual({
			apiBaseUrl: "http://localhost:3333/api",
			authBaseUrl: "http://localhost:3333",
			authBasePath: "/api/auth",
		});
	});
});

describe("deriveApiUrls (absoluto, escape hatch docker dev)", () => {
	it("origem pura: axios ganha /api, auth mantém origem pura p/ o client anexar", () => {
		expect(
			deriveApiUrls("http://localhost:3333", "", "http://localhost:3000"),
		).toEqual({
			apiBaseUrl: "http://localhost:3333/api",
			authBaseUrl: "http://localhost:3333",
			authBasePath: "/api/auth",
		});
	});

	it("terminada em /api: auth ganha /auth (nunca só /api)", () => {
		expect(
			deriveApiUrls("http://localhost:3333/api", "", "http://localhost:3000"),
		).toEqual({
			apiBaseUrl: "http://localhost:3333/api",
			authBaseUrl: "http://localhost:3333/api/auth",
			authBasePath: "/api/auth",
		});
	});

	it("terminada em /api/auth: axios remove /auth, auth usa como está", () => {
		expect(
			deriveApiUrls(
				"http://localhost:3333/api/auth/",
				"",
				"http://localhost:3000",
			),
		).toEqual({
			apiBaseUrl: "http://localhost:3333/api",
			authBaseUrl: "http://localhost:3333/api/auth",
			authBasePath: "/api/auth",
		});
	});
});

describe("normalizeBasePath", () => {
	it("undefined (nenhum env define) vira raiz", () => {
		expect(normalizeBasePath(undefined)).toBe("");
	});

	it("raiz explícita vira vazio", () => {
		expect(normalizeBasePath("/")).toBe("");
		expect(normalizeBasePath("")).toBe("");
	});

	it("subpath com/sem barras vira /echo", () => {
		expect(normalizeBasePath("/echo/")).toBe("/echo");
		expect(normalizeBasePath("echo")).toBe("/echo");
	});
});

describe("withBase", () => {
	it("sem base path (raiz), mantém o caminho", () => {
		expect(withBase("/sign-in")).toBe("/sign-in");
	});
});
