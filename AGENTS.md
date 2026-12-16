# echo-web — Guia para agentes

Frontend do Echo: upload, transcrição e resumo de áudios/vídeos.
React 19 + TypeScript, Vite 7, TanStack Router (file-based) + TanStack Query,
Tailwind 4 + shadcn/ui (Radix), Zod + React Hook Form, Biome, Vitest.

## Arquitetura

```
src/
  components/       # componentes compartilhados (Topbar, PlanUsage, shadcn/ui em ui/)
  config/           # constantes e regras de upload (constantes.ts, upload.ts)
  context/          # tema, toast
  hooks/            # auth, mídias, upload, planos, resumo (TanStack Query)
  integrations/     # providers TanStack Query (root-provider, devtools)
  lib/              # api client (axios), limites de plano, utilitários, api-error
  routes/           # rotas file-based do TanStack Router
  schemas/          # validação de formulários (zod)
  types/            # tipos do contrato HTTP (cópia manual do echo-api)
```

- Roteamento file-based: arquivos em `src/routes` geram `routeTree.gen.ts` (não editar manualmente).
- Layouts por prefixo de rota: `_auth` (deslogado), `_authenticate` (logado), `_home`.
- Rotas com componentes colocalizados em `routes/.../-components/`.
- Alias `@` → `src`.

### Convenções de código

- TypeScript strict (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
- Biome: **tabs** (indentStyle tab), aspas duplas, lineWidth padrão. `routeTree.gen.ts` e `styles.css` ignorados.
- React 19, hooks funcionais. Sem classes.
- Componentes shadcn em `components/ui` (new-york style). Adicionar via CLI quando necessário.
- Estilização Tailwind 4 (`@tailwindcss/vite`), variáveis CSS, tema claro/escuro via `ThemeContext`.
- Testes: Vitest + jsdom, arquivos `*.test.{ts,tsx}` em `src/`. Sem e2e browser automatizado.

### Autenticação

- Access token em `localStorage` (`auth_token`)? O client better-auth gerencia sessão; API via cookie httpOnly.
- Axios `api` usa `withCredentials: true` (refresh token em cookie).
- Em 401, renovar token uma vez e repetir; se falhar, limpar e ir para `/sign-in`.
- `authClient` (better-auth/react) usa `AUTH_BASE_URL`/`AUTH_BASE_PATH` derivados em `src/lib/api.ts`.
- Guardas de rota em `beforeLoad` dos layouts (`_auth`, `_authenticate`) via `authClient.getSession()`.

### Dados (TanStack Query)

- Hooks em `src/hooks/use*.ts` encapsulam queries/mutations e invalidações.
- Query keys: `["medias", params]`, `["media", id]`, `["profile"]`, `["tags"]`.
- `staleTime` explícito por hook (1 min mídias, 10 min tags).
- Mutations invalidam queries relevantes (ex.: upload invalida `medias` e `profile`).

### Limites de plano (fonte única: `/me`)

- `useUserLimits` deriva tudo de `GET /me` (plano, minutos usados/restantes, fim do ciclo).
- Regras puras em `src/lib/limits.ts`, cobertas por testes:
  - upload bloqueado sem minutos restantes;
  - duração arredondada para cima em minutos (igual à API);
  - resumo limitado por `maxSummaryAttemptsPerMedia` (não consome minutos).

### Fluxo de upload (2 passos)

1. `POST /files/upload` → `{ url, key, filename, duration }`.
2. `POST /medias` cria a mídia com `url`, `storageKey` (o `key`), etc.
O front **nunca** cria a mídia durante o upload (evita duplicidade). Orquestrado por
`useUploadAndCreateMedia`.

### Contratos (drift manual)

- `src/types` e `src/schemas` são cópia consciente do contrato do `echo-api`.
- Sem verificação automática de drift: ao mudar payload na API, atualize este repo.
- Códigos de erro estáveis consumidos em `src/lib/api-error.ts` (`API_ERROR_MESSAGES`).
  Novo código na API ⇒ adicionar entrada aqui para mensagem amigável em PT-BR.

### API client

- `src/lib/api.ts`: `deriveApiUrls` resolve Axios (`API_BASE_URL`) e auth (`AUTH_BASE_URL`/`AUTH_BASE_PATH`)
  a partir de `VITE_API_URL`/`VITE_BASE_PATH` (ver `src/lib/base.ts`). Same-origin por padrão
  (`<base>/api`); absoluto só no docker dev nativo. Axios com `withCredentials`.
- Interceptor de resposta normaliza mensagem via `getApiErrorMessage`.

### Variáveis de ambiente

- `VITE_API_URL` (opcional; vazia = same-origin derivada de `VITE_BASE_PATH`), embutida no bundle em build.
- `VITE_BASE_PATH` (`/` local, `/echo/` no homelab) — controla assets, basepath do router e prefixo da API.
- Em produção defina antes de `pnpm build` (Dockerfile aceita `--build-arg`).

### Comandos

```bash
pnpm dev          # vite :3000
pnpm build        # build + tsc --noEmit
pnpm preview
pnpm typecheck
pnpm test         # vitest
pnpm lint / lint:fix
pnpm format
```

### Onde procurar

| Tarefa | Arquivo(s) |
| --- | --- |
| Nova página/rota | `src/routes` (file-based; regenera `routeTree.gen.ts`) |
| Novo hook de dados | `src/hooks/use*.ts` |
| Novo componente compartilhado | `src/components/` (shadcn em `components/ui`) |
| Tipos do contrato HTTP | `src/types/*.ts` (sincronizar com API) |
| Schemas de formulário | `src/schemas/*.schema.ts` |
| Regras puras de limite | `src/lib/limits.ts` (+ testes) |
| Mensagens de erro amigáveis | `src/lib/api-error.ts` |
| Configuração de upload | `src/config/upload.ts` |
| Cliente HTTP | `src/lib/api.ts` |
| Auth client | `src/lib/auth-client.ts` |

### Não fazer

- Não editar `routeTree.gen.ts` manualmente.
- Não ler limites do `localStorage` (fonte é `/me`).
- Não criar mídia durante o upload (2 passos).
- Não assumir drift automático de contratos: atualizar tipos/schemas manualmente.
- Não usar `any` sem necessidade; strict ativo.

### Particularidades

- Biome usa tabs (diferente da API que usa espaços).
- `noUnusedLocals`/`noUnusedParameters` desligados (mais permissivo).
- `@tanstack/router-plugin` gera rotas em build/dev.
- Componentes de rota colocalizados em pastas `-components`.
- Deploy: nginx com fallback SPA para `index.html`.

### Observabilidade

- **Sentry**: configurado em `src/lib/sentry.ts` e inicializado em `src/main.tsx`. Ativo apenas quando `VITE_SENTRY_DSN` está preenchido. Captura erros de JavaScript não tratados e erros de API (via interceptor de resposta do Axios).
- **Logger de front**: `src/lib/logger.ts` fornece `getOrCreateTraceId()`, `sendLogToLoki()`, `logError()` e `logEvent()`. O traceId é persistido em `sessionStorage` e enviado no header `X-Trace-ID` de todas as requisições da API (via interceptor de request do Axios).
- **Axios interceptors**: `src/lib/api.ts` injeta `X-Trace-ID` em toda requisição e captura o `X-Trace-ID` da resposta para atualizar o sessionStorage. Erros de API são logados automaticamente via `logError()`.
- **Env vars**: `VITE_SENTRY_DSN`, `VITE_LOKI_URL`, `VITE_API_URL`.

## Commits e hooks (pre-commit / pre-push)

O repositório usa `husky` com `pre-commit` (`lint` + `typecheck`) e `pre-push` (`test`).

**Regra obrigatória:** ao fazer `git commit` ou `git push`, **nunca pule** os hooks com `--no-verify` (pre-commit) nem `--no-verify` / `push --no-verify` (pre-push). Se o `pre-commit` ou `pre-push` falhar, você deve **corrigir os erros** relatados antes de comitar — mesmo que os arquivos com erro não tenham sido alterados por você. O objetivo é manter a árvore sempre passando no lint, typecheck e testes.

Fluxo correto quando o hook falha:
1. Leia o diagnóstico emitido pelo Biome / tsc / vitest.
2. Corrija os arquivos indicados (incluindo erros pré-existentes, se houver).
3. Refaça `git add` e tente o commit novamente.
4. Só use `--no-verify` em caso de emergência explícita e documentada pelo time, nunca como rotina.
