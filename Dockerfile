# syntax=docker/dockerfile:1

# One image that serves the calculator API and the built SPA from the same
# origin. Build and run with `docker compose up --build`, or:
#   docker build -t turbo-octo-invention .
#   docker run --rm -p 8080:8080 turbo-octo-invention

# Versions follow the project: Node 24 LTS (frontend toolchain) and the Go
# release named in backend/go.mod.
ARG NODE_VERSION=24
ARG GO_VERSION=1.27

# ---- 1. Frontend: static SPA bundle -----------------------------------------
# Debian slim rather than Alpine: Vite, Tailwind and Rolldown ship native
# binaries, and the glibc builds are the ones the lockfile is tested with.
# The output is platform-independent, so this stage runs on the build host.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-slim AS frontend
WORKDIR /src/frontend
ENV CI=true
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund
COPY frontend/ ./
# typecheck + vite build → /src/frontend/dist
RUN npm run build

# ---- 2. Backend: static Go binary -------------------------------------------
# Cross-compiles on the build host for the target platform, so multi-arch
# builds need no emulation.
FROM --platform=$BUILDPLATFORM golang:${GO_VERSION} AS backend
WORKDIR /src/backend
ENV GOTOOLCHAIN=local
# go.sum does not exist yet (stdlib only); the glob keeps this step valid once
# a dependency is added.
COPY backend/go.mod backend/go.sum* ./
RUN --mount=type=cache,target=/go/pkg/mod \
    go mod download
COPY backend/ ./
ARG TARGETOS
ARG TARGETARCH
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

# ---- 3. Runtime --------------------------------------------------------------
# distroless/static: CA certificates, tzdata, /etc/passwd with a nonroot user
# and nothing else (no shell, no package manager). A CGO_ENABLED=0 binary
# needs no libc, so this is the smallest image that still runs as a named
# non-root user. scratch would also work but needs those files copied by hand.
FROM gcr.io/distroless/static-debian13:nonroot

LABEL org.opencontainers.image.title="turbo-octo-invention" \
      org.opencontainers.image.description="Calculator: Go REST API serving a React SPA" \
      org.opencontainers.image.source="https://github.com/henriko202/turbo-octo-invention"

COPY --from=backend /out/api /app/api
COPY --from=frontend /src/frontend/dist /app/web

ENV PORT=8080 \
    STATIC_DIR=/app/web \
    LOG_LEVEL=info

# 65532 is distroless's nonroot user. Numeric, so Kubernetes runAsNonRoot can
# verify it without reading /etc/passwd.
USER 65532:65532
EXPOSE 8080

# The image has no curl or shell: the binary probes its own /healthz. A probe
# is one short-lived process and one loopback request, so a 10s interval is
# cheap and reports "healthy" soon after start.
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=3 \
    CMD ["/app/api", "healthcheck"]

ENTRYPOINT ["/app/api"]
