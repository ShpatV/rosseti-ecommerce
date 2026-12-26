# syntax=docker/dockerfile:1.7
# One image, two roles: API (default) and worker (`node dist/worker.js`).
# Build from the repo root: docker build -f apps/api/Dockerfile .

FROM node:26-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @rosseti/api... --ignore-scripts
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @rosseti/api exec prisma generate \
 && pnpm --filter @rosseti/api build \
 && pnpm --filter @rosseti/api deploy --prod --legacy --ignore-scripts /out \
 && cp -r apps/api/dist apps/api/prisma /out/

# Migration/provisioning job: has the Prisma CLI. Run once per deploy, before the API.
FROM build AS migrate
WORKDIR /repo/apps/api
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node --import tsx src/db/provision-cli.ts"]

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out ./
# Locally stored product photos (a shared volume in compose; R2 in production).
RUN mkdir -p /app/media && chown node:node /app/media
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/server.js"]
