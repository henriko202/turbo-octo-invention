# Where Stuff Lives (Backend)

The backend follows the same **Locality of Behavior** rule as the frontend, in idiomatic Go: **package by feature**.
Everything one feature needs lives in that feature's package under `internal/`: its domain rules, HTTP transport,
problem codes, route registration and tests. Feature-agnostic infrastructure lives in `internal/platform/`.
`cmd/api` is the composition root and the only place that sees every feature.

The service uses the standard library only (`net/http` ServeMux, `log/slog`, `encoding/json/v2`), at runtime and in
tests.

```text
backend/
├── cmd/api/
│   ├── main.go                # Composition root: signals, config, logger, listener; execute/run(ctx, getenv, stdout) are testable
│   ├── healthcheck.go         # `api healthcheck`: GETs 127.0.0.1:$PORT/healthz, exits 0/1 (the distroless image has no curl)
│   └── routes.go              # newHandler: mounts every feature and the middleware stack (main.go only opens the SPA's files)
├── internal/
│   ├── calculator/            # The calculation feature
│   │   ├── operation.go       # Domain: Operation, the operations registry, Calculate, per-operation math rules
│   │   ├── errors.go          # Domain: sentinel errors + OperandCountError
│   │   ├── normalize.go       # Domain: result normalization (15 significant digits, -0 → 0)
│   │   ├── http.go            # Transport: Register (POST /api/v1/calculations), handler, response DTO
│   │   ├── decode.go          # Transport: request DTO, Content-Type check, body limit, strict JSON decoding
│   │   ├── problems.go        # Transport: problem codes; maps every error to an RFC 9457 problem
│   │   └── *_test.go          # Table-driven domain tests, a normalize fuzz test, httptest handler tests
│   ├── health/                # Liveness: GET /healthz (site mux, probed by the container HEALTHCHECK through
│   │                          #   `api healthcheck`) and GET /api/v1/health (API mux, polled by the SPA, `no-store`)
│   ├── spa/                   # Serves the built frontend from STATIC_DIR, index.html fallback for client routes
│   └── platform/              # Infrastructure. Knows nothing about any feature
│       ├── config/            # Env → Config (PORT, STATIC_DIR, LOG_LEVEL); reports every invalid value at once
│       ├── respond/           # JSON and problem+json writers, RFC 9110 titles, 404/405 problem fallback for a ServeMux
│       ├── middleware/        # Chain, RequestID, AccessLog, Recover, SecurityHeaders
│       └── server/            # http.Server with explicit timeouts and graceful shutdown
├── .golangci.yml              # Linters, including the import boundaries
└── go.mod                     # No dependencies
```

## Inside a Feature

The calculator splits its files by concern but keeps them in one package. The domain files (`operation.go`,
`errors.go`, `normalize.go`) do not import `net/http`, so the math is tested by calling `Calculate` directly. The
transport files turn a request into `Calculate` arguments and its errors into problems. There are no service or
repository layers: there is one implementation of everything and nothing to swap.

A request flows `decodeCalculation` → `Calculate` → `normalize` → `respond.JSON`. Any error on the way goes through
`problemFor`, the single table from errors to `status` + `code` + `detail`. An error without a mapping panics there,
and `Recover` turns it into a logged 500, so a forgotten mapping fails loudly in tests instead of shipping.

## Routing

```text
RequestID → AccessLog → Recover → SecurityHeaders → root mux
                                                    ├── /api/, /api → API mux   (problem fallback)  calculator, health (RegisterAPI)
                                                    └── /           → site mux  (problem fallback)  health (Register), spa (GET /)
```

API routes live on their own mux behind the `/api/` prefix. An unknown `/api/` path is answered by that mux with a
404 problem and can never reach the SPA's catch-all `GET /` on the site mux. One mux could not do this: ServeMux
rejects `GET /` next to `/api/` as conflicting patterns, and a method-less catch-all would hide every 405.
`respond.WithProblemFallback` replaces ServeMux's text/plain 404 and 405 pages with problems and keeps its `Allow`
header. Without `STATIC_DIR` the SPA is not mounted and the service is API-only.

A feature may mount routes on both muxes through two functions. `health.Register` puts `GET /healthz` on the site mux
for the container probe; `health.RegisterAPI` puts the same answer at `GET /api/v1/health` on the API mux, because
`/api/v1` is the only prefix the Vite dev proxy and a typical reverse proxy forward. The browser polls that one, so it
is sent with `Cache-Control: no-store`.

## Import Rules

Imports only flow one way:

```text
cmd/api
  ↓
internal/calculator, internal/health, internal/spa      (features never import each other)
  ↓
internal/platform/*                                     (never imports a feature)
  ↓
standard library
```

- **`cmd/api`** may import every package. Nothing imports it.
- **Features** never import other features. They may import `platform/`.
- **`platform/`** imports only the standard library and other `platform/` packages.
- **Shared code** moves by kind: if two features need it, it is feature-agnostic by definition and moves to
  `platform/`. The strict JSON decoder in `calculator/decode.go` is the next candidate once a second feature reads
  JSON bodies.
- **Problem codes** belong to their owner: the calculator's codes live in `calculator/problems.go`; only the codes
  every feature shares (`not_found`, `method_not_allowed`, `internal_error`) live in `platform/respond`.
- **Domain files** inside a feature do not import `net/http`. This one is a convention checked in review, not by lint.

The payoff matches the frontend's: to change a feature you read one folder, to delete one you delete a folder and
one line in `routes.go`, and `platform/` stays reusable because it cannot grow feature knowledge.

## Enforcing the Rules

The boundaries are enforced by [`depguard`](https://github.com/OpenPeeDeeP/depguard) through golangci-lint v2. Both
rules are strict allow-lists, so a single rule covers both directions: any package under `internal/` may import only
the standard library and `platform/`, which forbids feature → feature and platform → feature alike. New feature
packages are covered without touching the config.

```yaml
# backend/.golangci.yml (excerpt)
depguard:
  rules:
    stdlib-only:
      list-mode: strict
      files: [$all]
      allow: [$gostd, github.com/henriko202/turbo-octo-invention/backend]
    internal-boundaries:
      list-mode: strict
      files: ["**/internal/**"]
      allow:
        [
          $gostd,
          github.com/henriko202/turbo-octo-invention/backend/internal/platform,
        ]
```

```shell
cd backend
go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest run
# internal\calculator\x.go:5:2: import '.../internal/health' is not allowed from list 'internal-boundaries' (depguard)
```

## Adding an Operation

1. In `calculator/operation.go`, add the constant (its string is the wire name and part of the public API) and one
   entry in the `operations` registry: `unary(...)` or `binary(...)` around an evaluator. The evaluator returns a
   domain error for inputs without an answer. `Calculate` already checks the operand count, rejects NaN and ±Inf
   results and normalizes the result.
2. If the operation needs a new error, add a sentinel to `errors.go` and its status, code and detail to
   `problems.go`. Tell the frontend the new code so it can translate it.
3. Add rows to `TestCalculate` and `TestCalculateErrors`, a success row to `TestCalculationSuccess`, and update
   `TestOperations` and the supported-operations detail in `TestCalculationProblems`.

## Adding a Feature Package

1. Create `internal/<feature>/` with a `Register(mux *http.ServeMux)` that mounts its routes with method + path
   patterns. Keep its domain, transport, problem codes and tests inside the package.
2. Write responses with `platform/respond` so errors are problems like everywhere else.
3. Mount it in `cmd/api/routes.go`: API routes on the `api` mux under `/api/v1/`, anything else on the `site` mux.
4. Add a row to `TestRoutes` in `cmd/api/routes_test.go` for its paths.
