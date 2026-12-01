# syntax=docker/dockerfile:1
# Сборка web. Контекст — корень репозитория (см. docker-compose.yml, build.context: ..).
#   docker build -f apps/web/Dockerfile -t language-flashcards-web .

# --- зависимости и сборка статики -------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY apps/web/tsconfig.json apps/web/tsconfig.node.json apps/web/vite.config.ts apps/web/index.html ./
COPY apps/web/src ./src
# Без этого Vite не видит public/ и в dist не попадают favicon/apple-touch-icon.
COPY apps/web/public ./public
RUN npm run build

# --- раздача статики и прокси на API ----------------------------------------
FROM nginx:alpine AS runtime

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
