# Dockerfile for the fragments microservice
# Multi-stage build: install production dependencies in one stage,
# then copy only what's needed into a small, non-root runtime image.

###############################################################################
# Stage 0: install production dependencies only
FROM node:25.6.1-alpine@sha256:b9b5737eabd423ba73b21fe2e82332c0656d571daf1ebf19b0f89d0dd0d3ca93 AS dependencies

ENV NODE_ENV=production \
    NPM_CONFIG_LOGLEVEL=warn \
    NPM_CONFIG_COLOR=false

WORKDIR /app

# Copy only the package files first so this layer is cached
# until our dependencies actually change
COPY package*.json ./

# Exact versions from package-lock.json, no devDependencies (jest, eslint, etc.)
RUN npm ci --omit=dev

###############################################################################
# Stage 1: production runtime
FROM node:25.6.1-alpine@sha256:b9b5737eabd423ba73b21fe2e82332c0656d571daf1ebf19b0f89d0dd0d3ca93 AS production

LABEL maintainer="Kevin Timachy <kevintimachy@gmail.com>"
LABEL description="Fragments node.js microservice"

ENV NODE_ENV=production \
    PORT=8080

# dumb-init runs as PID 1 so signals (e.g., SIGTERM from docker stop) are handled properly
RUN apk add --no-cache dumb-init=~1.2.5

WORKDIR /app

# Copy files owned by the unprivileged `node` user
COPY --chown=node:node --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node ./src ./src
COPY --chown=node:node ./tests/.htpasswd ./tests/.htpasswd

# Don't run as root (uid/gid 1000 is the `node` user in the official image)
USER --chown=node:node

EXPOSE 8080

# Alpine has wget (via BusyBox) but not curl.
# Exec form with `sh -c` so ${PORT} is still expanded at runtime.
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD ["sh", "-c", "wget -qO- http://localhost:${PORT}/ || exit 1"]

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/index.js"]
