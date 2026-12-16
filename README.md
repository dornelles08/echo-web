# echo-web

Frontend do Echo — upload, transcrição e resumo de áudios e vídeos.

## Stack

- React 19 + TypeScript
- Vite 7
- TanStack Router (file-based) + TanStack Query
- Tailwind CSS 4 + shadcn/ui (Radix)
- Zod + React Hook Form
- Biome (lint/format), Vitest (testes)

## Setup

Requisitos: Node.js 24+ e pnpm. A API (`echo-api`) precisa estar rodando.

```bash
pnpm install
cp .env.example .env
pnpm dev
```

A aplicação sobe em `http://localhost:3000`.

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `VITE_API_URL` | URL absoluta da API — **opcional** (docker dev nativo sem proxy). Vazia = same-origin, derivada de `VITE_BASE_PATH` (`/api` local; `/echo/api` no homelab) |
| `VITE_BASE_PATH` | Base path do app (`/` local; `/echo/` no homelab) |

Variáveis `VITE_*` são embutidas no bundle em tempo de build — em produção, defina-as antes de
`pnpm build` (o `Dockerfile` aceita `--build-arg VITE_API_URL=...`).

## Scripts

| Script | Descrição |
| --- | --- |
| `pnpm dev` | servidor de desenvolvimento na porta 3000 |
| `pnpm build` | build de produção em `dist/` + typecheck |
| `pnpm preview` | serve o build localmente |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | testes com Vitest |
| `pnpm lint` | Biome check |
| `pnpm lint:fix` | Biome check + fix |

## Estrutura

```
src/
  components/       # componentes compartilhados (Topbar, PlanUsage, shadcn/ui, ...)
  config/           # constantes e regras de upload
  context/          # tema
  hooks/            # auth, mídias, upload, planos, resumo
  integrations/     # providers do TanStack Query
  lib/              # api client, limites de plano, utilitários
  routes/           # rotas file-based do TanStack Router
  schemas/          # validação de formulários (zod)
  types/            # tipos do contrato HTTP (duplicados de echo-api)
```

## Autenticação

- O access token fica em `localStorage` (`auth_token`).
- O refresh token fica em cookie `httpOnly`; o axios usa `withCredentials: true`.
- Em um `401`, o cliente renova o token uma vez e repete a requisição original. Se o refresh
  falhar, o token é limpo e o usuário vai para `/sign-in`.

## Limites de plano

`useUserLimits` deriva tudo de `GET /me` (plano, minutos usados/restantes e fim do ciclo). Não há
mais leitura de limites do `localStorage`. As regras puras ficam em `src/lib/limits.ts` e são
cobertas por testes:

- upload é bloqueado quando não há minutos restantes;
- a duração é arredondada para cima em minutos, igual à API;
- resumo é limitado por `maxSummaryAttemptsPerMedia` (resumos não consomem minutos).

## Fluxo de upload

1. `POST /files/upload` envia o arquivo e retorna `{ url, key, filename, duration }`.
2. `POST /medias` cria a mídia com `url`, `storageKey` (o `key`), `filename`, `duration`, `type`,
   `language`, `tags` e `prompt` opcional.

O front nunca cria a mídia durante o upload — isso evita duplicidade.

## Contratos

Os tipos em `src/types` e os schemas em `src/schemas` são uma cópia consciente do contrato exposto
pelo `echo-api`. Como os repositórios são independentes, não existe verificação automática de
drift: ao mudar um payload na API, atualize este repositório.

## Deploy

A imagem usa nginx **somente com fallback de SPA** para `index.html` — ele nunca
faz proxy para a API. Quem separa frontend de API é o proxy reverso da
infraestrutura:

- **Homelab**: o nginx externo recebe `https://<host>/echo`, entrega o frontend
  buildado com `VITE_BASE_PATH=/echo/` (same-origin; as chamadas saem para
  `/echo/api/...`) e encaminha `/echo/api/...` para `echo-api:3333/api/...`:

  ```nginx
  location = /echo { return 301 /echo/; }
  location = /echo/api { return 301 /echo/api/; }

  # API: /echo/api/... → backend /api/... (o proxy_pass com URI substitui o
  # prefixo /echo/api/ por /api/ — o caminho chega ao backend com /api)
  location ^~ /echo/api/ {
      proxy_pass http://echo-api:3333/api/;
      proxy_http_version 1.1;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
      client_max_body_size 512m;   # uploads (multipart da API: até 500MB)
      proxy_read_timeout 300s;     # upload + ffprobe síncronos no backend
      proxy_send_timeout 300s;
  }

  # Frontend: /echo/... → frontend /...
  location ^~ /echo/ {
      proxy_pass http://echo-web:80/;
      proxy_http_version 1.1;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
  }
  ```

- **Docker dev nativo** (sem proxy reverso): `docker-compose.yml` deste repo
  builda com `VITE_API_URL=http://localhost:3333/api` e o browser chama a API
  direto na porta publicada (`docker-compose.yml` do `echo-api`).
- **Dev com Vite** (`pnpm dev`): o proxy de `/api` em `vite.config.ts`
  encaminha para `http://localhost:3333` sem remover o prefixo.

## Stack completa com Docker

API, worker e web sobem por composes separados (infra compartilhada externa:
Postgres/Redis/MinIO). Ver `docker-compose.yml` de cada repositório. A web
fica em `http://localhost:3000` e a API em `http://localhost:3333`.
