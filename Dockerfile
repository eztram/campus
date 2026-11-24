# syntax=docker/dockerfile:1
# Campus static build (RC and production). Multi-stage: Node build -> nginx static runtime.
# release.json records the commit/branch Coolify built: Coolify injects SOURCE_COMMIT (needs Advanced > "Source commit availability" = "Available during build") and COOLIFY_BRANCH as ARGs,
# so the image never depends on a .git directory.
ARG NODE_VERSION=24.14.0
ARG NGINX_VERSION=1.28

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG SOURCE_COMMIT
ARG COOLIFY_BRANCH
ENV RELEASE_COMMIT_SHA=${SOURCE_COMMIT} RELEASE_BRANCH_NAME=${COOLIFY_BRANCH}
# Fail the build instead of shipping a release.json that does not say what was built.
# In Coolify set Advanced -> "Source commit availability" = "Available during build" so SOURCE_COMMIT (40-hex) reaches this stage.
RUN if ! printf '%s' "${SOURCE_COMMIT}" | grep -Eq '^[0-9a-f]{40}$'; then \
      echo "ERROR: SOURCE_COMMIT must be a full 40-hex commit SHA (Coolify: Advanced > Source commit availability > Available during build)." >&2; exit 1; fi
RUN npm run build

FROM nginx:${NGINX_VERSION}-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
EXPOSE 80
