FROM openbot-openbot-auth-api:latest

WORKDIR /app
COPY packages ./packages
COPY src ./src

WORKDIR /app/apps/auth-api
EXPOSE 3100

CMD ["sh", "-c", "bun run db:migrate:local && NODE_OPTIONS='--max-old-space-size=6144' node /app/node_modules/vite/bin/vite.js dev"]
