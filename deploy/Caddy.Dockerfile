# Builds the React app and puts it into a Caddy image together with deploy/Caddyfile.
# Build context: repository root (see docker-compose.prod.yml).

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Served from the root of the domain (GitHub Pages used /website-asimbv/).
ENV VITE_BASE=/
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
