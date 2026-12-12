# Mobale, built and served by nginx. Set SILO_URL to pass /api on to your Silo server (see README.md).
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 docker/40-mobale-api.sh /docker-entrypoint.d/40-mobale-api.sh
COPY --from=build /app/dist /usr/share/nginx/html
