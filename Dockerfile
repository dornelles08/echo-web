FROM node:24-alpine AS build

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --no-frozen-lockfile

COPY . .

# Vazio = same-origin (a API é derivada de VITE_BASE_PATH: /api local, /echo/api no homelab).
# Absoluto (http://localhost:3333/api) só no docker dev nativo sem proxy reverso.
ARG VITE_API_URL=
ARG VITE_BASE_PATH=/
ARG VITE_SENTRY_DSN=
ARG VITE_LOKI_URL=

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_BASE_PATH=$VITE_BASE_PATH
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
ENV VITE_LOKI_URL=$VITE_LOKI_URL

RUN pnpm build

FROM nginx:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
