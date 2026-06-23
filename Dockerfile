# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build stage: produce the static site in /app/dist
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# Install deps first (better layer caching). --omit=dev is safe here: astro
# build only needs runtime deps; the devDeps (astro check, sharp, satori, etc.)
# are only used by `npm run check` / `npm run assets`, which we don't run here.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy source and build. Media + branded assets are already committed under
# /public, so no ffmpeg / asset generation is needed in the image.
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# Runtime stage: serve the static files with nginx
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runtime

# Static-site nginx config (clean URLs, caching, gzip, branded 404).
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

# Simple healthcheck so Coolify can tell the container is up.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

# nginx:alpine already runs nginx in the foreground by default.
