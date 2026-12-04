FROM oven/bun:1.4.2 AS bunbin

FROM node:24-bookworm-slim
WORKDIR /app

COPY --from=bunbin /usr/local/bin/bun /usr/local/bin/bun

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*

ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package.json bun.lock bunfig.toml tsconfig.base.json tsconfig.json tsconfig.node.json tsconfig.web.json ./
COPY patches ./patches
COPY apps/auth-api/package.json ./apps/auth-api/package.json
COPY packages/brand/package.json ./packages/brand/package.json
COPY packages/charts/package.json ./packages/charts/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/logging/package.json ./packages/logging/package.json
COPY packages/team-client/package.json ./packages/team-client/package.json
COPY packages/telemetry/package.json ./packages/telemetry/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/user-errors/package.json ./packages/user-errors/package.json
COPY packages/whatsapp/package.json ./packages/whatsapp/package.json
COPY remote/api/package.json ./remote/api/package.json

RUN bun install --frozen-lockfile --ignore-scripts

COPY CHANGELOG.md ./
COPY packages ./packages
COPY resources ./resources
COPY scripts ./scripts
COPY src ./src
COPY apps/mobile/CHANGELOG.md ./apps/mobile/CHANGELOG.md
COPY apps/site-router ./apps/site-router
COPY apps/auth-api ./apps/auth-api

RUN rm -rf /app/apps/auth-api/.wrangler

WORKDIR /app/apps/auth-api
EXPOSE 3100

CMD ["sh", "-c", "bun run db:migrate:local && NODE_OPTIONS='--max-old-space-size=6144' node /app/node_modules/vite/bin/vite.js dev"]
