# syntax=docker/dockerfile:1
# Сборка API. Контекст — корень репозитория (см. docker-compose.yml, build.context: ..).
#   docker build -f apps/api/Dockerfile -t language-flashcards-api .

# --- зависимости для сборки -------------------------------------------------
FROM node:24-alpine AS deps
WORKDIR /app
# lock-файл может отсутствовать в чистом клоне — тогда ставим по package.json
COPY apps/api/package.json apps/api/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

# --- компиляция TypeScript ---------------------------------------------------
FROM deps AS build
COPY apps/api/tsconfig.json apps/api/tsconfig.build.json apps/api/nest-cli.json ./
COPY apps/api/src ./src
RUN npm run build

# --- только production-зависимости ------------------------------------------
FROM node:24-alpine AS prod-deps
WORKDIR /app
COPY apps/api/package.json apps/api/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi \
    && npm cache clean --force

# --- runtime ----------------------------------------------------------------
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node apps/api/package.json ./package.json

USER node
EXPOSE 3000

# Порт и DATABASE_URL приходят из окружения (docker-compose.yml).
CMD ["node", "dist/main.js"]
