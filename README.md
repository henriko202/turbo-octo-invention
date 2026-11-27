# turbo-octo-invention

A client/server calculator. The backend is a Go REST API built on the standard library only; the frontend is a React
19 single-page app (Vite, TypeScript, Tailwind v4, shadcn/ui, TanStack Query, Zod, react-i18next). Every calculation
is computed by the server. In production a single Go binary serves both the API and the built SPA from one origin,
packaged as one Docker image.

- **Operations:** add, subtract, multiply, divide, power, square root, percentage.
- **Input:** on-screen keypad and the physical keyboard.
- **Languages:** English and Brazilian Portuguese, with locale-aware number formatting.
- **Errors:** the API returns RFC 9457 problem details with a stable machine-readable `code`; the UI shows a
  translated message for each code.

## Quick start (Docker)

Requires Docker with Compose v2.

```shell
git clone https://github.com/henriko202/turbo-octo-invention.git
cd turbo-octo-invention
docker compose up --build
```

Open <http://localhost:8080>. The first build takes a few minutes, mostly `npm ci`; rebuilds reuse the cached layers.
`docker compose ps` reports the container as `healthy` about 10 seconds after start. If port 8080 is taken, change the
host side of `ports` in `compose.yaml` (for example `"9090:8080"`).

Without Compose:

```shell
docker build -t turbo-octo-invention .
docker run --rm -p 8080:8080 turbo-octo-invention
```

The image is about 10.5 MB: a static Go binary and the SPA bundle on `gcr.io/distroless/static-debian13:nonroot`,
running as UID 65532 with a built-in healthcheck. `compose.yaml` adds a read-only root filesystem, drops all Linux
capabilities and sets `no-new-privileges`.

## Local development

| Tool           | Version                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| Go             | 1.27 (from `backend/go.mod`)                                            |
| Node.js        | 24 LTS                                                                  |
| npm            | bundled with Node                                                       |
| Docker/Compose | optional, for the image; verified with Docker 24.0.7 and Compose 2.23.3 |

Verified with Go 1.27.4, Node 24.19.0 and npm 12.0.2 on Windows 11, and with Node 24.22.3 / Go 1.27.4 in the Docker
build stages.

### Backend

```shell
cd backend
go run ./cmd/api
```

The API listens on <http://localhost:8080>. Without `STATIC_DIR` it is API-only: `/` returns a 404 problem. Logs are
JSON lines on stdout, one per request, with the request ID.

### Frontend

In a second terminal, with the backend running:

```shell
cd frontend
npm ci
npm run dev
```

Vite serves the app on <http://localhost:5173> and proxies `/api` to `http://localhost:8080`, so the browser sees a
single origin. If the backend runs elsewhere, set `VITE_API_PROXY_TARGET`:

```shell
PORT=9090 go run ./cmd/api                             # backend/, bash
VITE_API_PROXY_TARGET=http://localhost:9090 npm run dev  # frontend/, bash
```

```powershell
$env:PORT = '9090'; go run ./cmd/api                                # backend\
$env:VITE_API_PROXY_TARGET = 'http://localhost:9090'; npm run dev   # frontend\
```

### Both from one process, without Docker

This is what the image does:

```shell
cd frontend && npm run build                          # typecheck + build into frontend/dist
cd ../backend && STATIC_DIR=../frontend/dist go run ./cmd/api
```

In PowerShell: `$env:STATIC_DIR = '..\frontend\dist'; go run ./cmd/api`.

### Environment variables

Backend (read at startup; invalid values stop the process and are all reported at once):

| Variable     | Default          | Meaning                                                                                            |
| ------------ | ---------------- | -------------------------------------------------------------------------------------------------- |
| `PORT`       | `8080`           | TCP port, 0 to 65535, on all interfaces. `0` picks a free port.                                    |
| `STATIC_DIR` | empty (API only) | Directory of the built SPA. Must contain `index.html` or startup fails. The image sets `/app/web`. |
| `LOG_LEVEL`  | `info`           | `debug`, `info`, `warn` or `error`.                                                                |

Frontend (Vite, read from the environment or `frontend/.env*` files):

| Variable                | Default                 | Meaning                                                                                                         |
| ----------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | `/api/v1`               | Base URL of the API, baked in at build time. An absolute path or an http(s) URL; validated with Zod at startup. |
| `VITE_API_PROXY_TARGET` | `http://localhost:8080` | Where `npm run dev` and `npm run preview` forward `/api`. Dev tooling only, not part of the bundle.             |

A cross-origin `VITE_API_BASE_URL` would need CORS, which the backend does not implement (see
[design decisions](#single-origin-deployment)).

## API reference

| Method and path             | Purpose                                                                    |
| --------------------------- | -------------------------------------------------------------------------- |
| `POST /api/v1/calculations` | Run one calculation.                                                       |
| `GET /api/v1/health`        | Liveness for the UI. `200 {"status":"ok"}` with `Cache-Control: no-store`. |
| `GET /healthz`              | Liveness. `200 {"status":"ok"}`. Used by the container check.              |

### Request

`Content-Type: application/json` (parameters such as `charset=utf-8` are accepted), body at most 4096 bytes:

```json
{ "operation": "divide", "operands": [10, 4] }
```

Decoding is strict: both fields are required, field names are case-sensitive, and unknown fields, duplicate fields,
`null` operands, non-numeric operands, numbers outside the float64 range and trailing data are rejected.

### Response

`200 application/json`, the request echoed back with the result:

```json
{ "operation": "divide", "operands": [10, 4], "result": 2.5 }
```

Operands are echoed as the server parsed them (as float64, with `-0` written as `0`).

### Operations

| `operation`  | Operands | Result                                                                                                                                            |
| ------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add`        | 2        | a + b                                                                                                                                             |
| `subtract`   | 2        | a − b                                                                                                                                             |
| `multiply`   | 2        | a × b                                                                                                                                             |
| `divide`     | 2        | a ÷ b. Any zero divisor, including 0 ÷ 0 and ÷ −0, is `division_by_zero`.                                                                         |
| `power`      | 2        | a<sup>b</sup>. 0<sup>0</sup> = 1. 0 to a negative power is `division_by_zero`. A negative base with a non-integer exponent is `undefined_result`. |
| `sqrt`       | 1        | √a. a < 0 is `negative_square_root`; √−0 = 0.                                                                                                     |
| `percentage` | 2        | a % of b, i.e. a × b ÷ 100. `[15, 80]` is 12.                                                                                                     |

For every operation, a result that overflows float64 is `result_out_of_range`, a result that underflows becomes `0`,
and a zero result is always `0`, never `-0`. Non-integer results are rounded to 15 significant digits (see
[numbers](#numbers-float64-normalized-to-15-significant-digits)).

### Errors

Every error is `application/problem+json` ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)) with an extra `code`
member:

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "code": "division_by_zero",
  "detail": "Division by zero is undefined."
}
```

`code` is the contract and never changes meaning. `detail` is an English sentence for developers and logs; clients
should not display it. Every response, including errors, carries an `X-Request-ID` header that also appears in the
access log; a well-formed inbound `X-Request-ID` (1 to 128 visible ASCII characters) is kept.

| Status | `code`                   | When                                                                                          |
| ------ | ------------------------ | --------------------------------------------------------------------------------------------- |
| 400    | `invalid_json`           | Body is not JSON, or does not match the schema (missing field, wrong type, unknown field...). |
| 400    | `unsupported_operation`  | `operation` is not one of the seven names above (names are case-sensitive).                   |
| 400    | `invalid_operand_count`  | Wrong number of operands for the operation.                                                   |
| 413    | `payload_too_large`      | Body over 4096 bytes.                                                                         |
| 415    | `unsupported_media_type` | `Content-Type` is not `application/json`.                                                     |
| 422    | `division_by_zero`       | Zero divisor, or zero to a negative power.                                                    |
| 422    | `negative_square_root`   | Square root of a negative number.                                                             |
| 422    | `undefined_result`       | The result is not a real number (negative base, non-integer exponent).                        |
| 422    | `result_out_of_range`    | The result overflows float64.                                                                 |
| 404    | `not_found`              | No route at this path: any unknown `/api/...` path, or a missing file with an extension.      |
| 405    | `method_not_allowed`     | Known path, wrong method. The `Allow` header lists the valid ones.                            |
| 500    | `internal_error`         | Unexpected failure. The cause is logged, never returned.                                      |

**400 versus 422.** 400 means the request breaks the schema: the server cannot tell what was asked, and sending it
again unchanged is a client bug. 422 means the request is well-formed and understood, but the math has no
representable answer. That is an expected outcome of normal use, which the UI reports as a translated message.

### Examples

Output below is real, captured from the Docker image. Headers other than the status line and `Content-Type` are
omitted.

Success:

```shell
curl -si -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"multiply","operands":[12,3.5]}'
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{"operation":"multiply","operands":[12,3.5],"result":42}
```

Floating-point noise is removed:

```shell
curl -s -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"add","operands":[0.1,0.2]}'
```

```text
{"operation":"add","operands":[0.1,0.2],"result":0.3}
```

Unary operation (one operand):

```shell
curl -s -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"sqrt","operands":[2]}'
```

```text
{"operation":"sqrt","operands":[2],"result":1.4142135623731}
```

Percentage (15 % of 80):

```shell
curl -s -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"percentage","operands":[15,80]}'
```

```text
{"operation":"percentage","operands":[15,80],"result":12}
```

Division by zero (422):

```shell
curl -si -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"divide","operands":[1,0]}'
```

```text
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json

{"type":"about:blank","title":"Unprocessable Content","status":422,"code":"division_by_zero","detail":"Division by zero is undefined."}
```

Go's `net/http` still writes the RFC 7231 reason phrase in the status line; the problem `title` uses the RFC 9110
wording.

Malformed request (400), truncated JSON:

```shell
curl -si -X POST http://localhost:8080/api/v1/calculations \
  -H 'Content-Type: application/json' \
  -d '{"operation":"add","operands":[1,'
```

```text
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{"type":"about:blank","title":"Bad Request","status":400,"code":"invalid_json","detail":"Request body is empty or ends before the JSON value is complete."}
```

More 400s:

```shell
curl -s -X POST http://localhost:8080/api/v1/calculations -H 'Content-Type: application/json' \
  -d '{"operation":"sqrt","operands":[4,9]}'
# {"type":"about:blank","title":"Bad Request","status":400,"code":"invalid_operand_count","detail":"Operation \"sqrt\" takes exactly 1 operand."}

curl -s -X POST http://localhost:8080/api/v1/calculations -H 'Content-Type: application/json' \
  -d '{"operation":"modulo","operands":[7,2]}'
# {"type":"about:blank","title":"Bad Request","status":400,"code":"unsupported_operation","detail":"Operation is not supported. Supported operations: add, divide, multiply, percentage, power, sqrt, subtract."}

curl -s -X POST http://localhost:8080/api/v1/calculations -H 'Content-Type: application/json' \
  -d '{"operation":"add","operands":["1",2]}'
# {"type":"about:blank","title":"Bad Request","status":400,"code":"invalid_json","detail":"Value at \"/operands/0\" has the wrong type."}
```

Health, as the UI polls it (this one is shown with `Cache-Control` too; captured from `go run ./cmd/api`):

```shell
curl -si http://localhost:8080/api/v1/health
```

```text
HTTP/1.1 200 OK
Cache-Control: no-store
Content-Type: application/json

{"status":"ok"}
```

#### PowerShell

`Invoke-RestMethod` builds the JSON for you and works in both PowerShell 7 and Windows PowerShell 5.1:

```powershell
$body = @{ operation = 'divide'; operands = @(10, 4) } | ConvertTo-Json -Compress
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/v1/calculations `
  -ContentType 'application/json' -Body $body | ConvertTo-Json -Compress
```

```text
{"operation":"divide","operands":[10,4],"result":2.5}
```

A problem response throws; the body is in `ErrorDetails`:

```powershell
try {
  Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/v1/calculations `
    -ContentType 'application/json' -Body '{"operation":"divide","operands":[1,0]}'
} catch {
  "$([int]$_.Exception.Response.StatusCode) $($_.ErrorDetails.Message)"
}
```

```text
422 {"type":"about:blank","title":"Unprocessable Content","status":422,"code":"division_by_zero","detail":"Division by zero is undefined."}
```

`curl.exe` with inline JSON works in PowerShell 7.3 and later. Windows PowerShell 5.1 strips the inner double quotes,
and the server answers `invalid_json` ("Request body is not valid JSON (error at byte 1).").

```powershell
curl.exe -s -X POST http://localhost:8080/api/v1/calculations -H 'Content-Type: application/json' -d '{"operation":"sqrt","operands":[16]}'
```

```text
{"operation":"sqrt","operands":[16],"result":4}
```

## Testing and coverage

### Backend

```shell
cd backend
go test ./...
go test -coverprofile=coverage.out ./...
go tool cover -func=coverage.out                    # per-function summary and total
go tool cover -html=coverage.out -o coverage.html   # HTML report: backend/coverage.html
```

In PowerShell, quote flags that contain a dot, or PowerShell splits them:
`go test "-coverprofile=coverage.out" ./...`, `go tool cover "-func=coverage.out"`,
`go tool cover "-html=coverage.out" -o coverage.html`.

The tests are table-driven domain tests, `httptest` handler and routing tests, a test that starts the real server and
probes it with `api healthcheck`, and a fuzz test for result normalization:

```shell
go test -run='^$' -fuzz=FuzzNormalize -fuzztime=30s ./internal/calculator
```

`go test -race` needs cgo. On Windows without a C toolchain, run it in the Go image (PowerShell, from `backend/`):

```powershell
docker run --rm -v "${PWD}:/src" -w /src golang:1.27 go test -race ./...
```

On Linux or macOS with cgo, `go test -race ./...` works directly.

### Frontend

```shell
cd frontend
npm test                 # Vitest, jsdom
npm run test:coverage    # V8 coverage: frontend/coverage/index.html, plus frontend/coverage/lcov.info
```

Tests sit next to the code as `*.test.ts(x)`. API calls are mocked at the network level with MSW. Coverage excludes
the vendored shadcn/ui primitives, bootstrap files (`main.tsx`, `App.tsx`, `router.tsx`, i18n init), type-only files
and test helpers (see `frontend/vite.config.ts`).

### Coverage summary

Backend, statement coverage from `go test -coverprofile`:

| Package                        | Statements |
| ------------------------------ | ---------: |
| `cmd/api`                      |      84.2% |
| `internal/calculator`          |      98.1% |
| `internal/health`              |     100.0% |
| `internal/spa`                 |     100.0% |
| `internal/platform/config`     |     100.0% |
| `internal/platform/middleware` |      98.3% |
| `internal/platform/respond`    |     100.0% |
| `internal/platform/server`     |      85.7% |
| **Total**                      |  **95.5%** |

The uncovered statements in `cmd/api` are `main` itself (signal setup and `os.Exit`); `execute`, `run` and
`healthcheck` are tested.

Frontend, from `npm run test:coverage`:

<!-- frontend-coverage:start -->

| Statements | Branches | Functions |  Lines |
| ---------: | -------: | --------: | -----: |
|     99.33% |   97.80% |    99.21% | 99.75% |

31 test files, 428 tests.
<!-- frontend-coverage:end -->

`npm run test:coverage` fails if any of the four numbers drops below 90% (`thresholds` in `frontend/vite.config.ts`).

### Quality gates

| Side     | Check                     | Command (from the side's folder)                                                                                                                |
| -------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | Format                    | `gofmt -l .` (prints nothing when clean)                                                                                                        |
| Backend  | Vet                       | `go vet ./...`                                                                                                                                  |
| Backend  | Lint, imports, boundaries | `go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest run ./...`                                                                |
| Frontend | Lint and boundaries       | `npm run lint`                                                                                                                                  |
| Frontend | Format                    | `npm run format:check` (`npm run format` to fix)                                                                                                |
| Frontend | Types                     | `npm run typecheck`                                                                                                                             |
| Frontend | Production build          | `npm run build` (runs the typecheck first)                                                                                                      |
| Docker   | Dockerfile lint           | `docker run --rm -i hadolint/hadolint < Dockerfile` (repo root; in PowerShell `Get-Content Dockerfile \| docker run --rm -i hadolint/hadolint`) |

golangci-lint runs the `standard` set plus gosec, errorlint, revive, gocritic, depguard and others, and checks
`gofmt`/`goimports` formatting (`backend/.golangci.yml`). There is no CI pipeline yet; these commands are the gates.

## Project structure

```text
.
├── Dockerfile                  # Three stages: SPA build (Node), static binary (Go), distroless runtime
├── compose.yaml                # One hardened service on port 8080
├── backend/                    # Go module, standard library only
│   ├── cmd/api/                # Composition root: main, `api healthcheck`, route wiring
│   ├── internal/calculator/    # The calculation feature: math, HTTP handler, problem codes, tests
│   ├── internal/health/        # GET /healthz and GET /api/v1/health
│   ├── internal/spa/           # Serves STATIC_DIR with index.html fallback
│   ├── internal/platform/      # Feature-agnostic: config, respond (JSON/problems), middleware, server
│   └── .golangci.yml           # Linters, including the depguard import boundaries
├── frontend/                   # Vite + React app
│   ├── public/locales/         # en and pt-BR translations, one JSON per namespace
│   ├── src/pages/Calculator/   # The calculator page: domain, requests, mutations, hooks, utils, components
│   ├── src/lib/                # API client and errors, env validation, i18n, number formatting, query client
│   ├── src/router/             # App shell, route error boundary
│   ├── src/components/         # shadcn/ui primitives (ui/) and shared components
│   └── eslint.config.js        # ESLint, including eslint-plugin-boundaries
├── BACKEND_ARCHITECTURE.md
└── FRONTEND_ARCHITECTURE.md
```

Both sides follow **Locality of Behavior**: the code for one feature lives together in one folder (its domain rules,
transport, error codes and tests) instead of being spread across technical layers, so changing or deleting a feature
means reading or deleting one folder. The import rules that keep it that way are enforced by lint. On the frontend,
`eslint-plugin-boundaries` lets pages, Modules and Shared components import only downward and only through public
entry points, and never from a sibling page. On the backend, golangci-lint's `depguard` allows a package under
`internal/` to import only the standard library and `internal/platform`, so features never import each other and
`platform` never imports a feature.

For the frontend architecture, check out [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md). For the backend, see
[BACKEND_ARCHITECTURE.md](BACKEND_ARCHITECTURE.md).

## Design decisions and assumptions

### One resource endpoint

All operations go through `POST /api/v1/calculations` with the operation named in the body, rather than `/add`,
`/divide` and so on. A calculation is one resource with one schema, one validation path and one error mapping;
adding an operation is one registry entry in `calculator/operation.go`, not a new route. The trade-off is that the
operation is not visible in the URL, so per-operation routing, caching or metrics would have to read the body.
`POST` rather than `GET` because the input is a structured body and nothing is cached.

### Problem details with stable codes

Errors follow RFC 9457 with an added `code`. Clients branch on `code`, never on English text, so `detail` can be
reworded freely. The frontend maps each code to a translation key (`CALCULATOR_ERROR_TRANSLATION_KEYS`) and never
displays server text, which is what makes the error messages translatable. The status split is deliberate: 400 for
schema violations, 422 for well-formed requests with no mathematical answer (see [errors](#errors)). Every error the
handler can produce goes through one function, `problemFor`; an error without a mapping panics there and becomes a
logged 500, so a missing mapping fails tests instead of shipping.

### Numbers: float64, normalized to 15 significant digits

The server computes in IEEE 754 float64 and rounds non-integer results to 15 significant digits, the precision float64
can round-trip for any decimal. That removes binary noise: `0.1 + 0.2` is `0.3` and `1.1 × 1.1` is `1.21`. Integers
up to 2<sup>53</sup> are exact in float64 and are returned untouched, so `999999999999999 + 2` stays
`1000000000000001` (16 digits). The trade-off is that this is not arbitrary precision. Integers beyond 2<sup>53</sup>
lose digits on input (`12345678901234567890` is echoed as `12345678901234567000`) and are rounded to 15 digits on
output. Magnitudes are limited to about ±1.8 × 10<sup>308</sup>. Results smaller than float64 can represent become
`0`. A decimal type would avoid all of this, but would add a dependency or a hand-written implementation for little
gain in a keypad calculator.

The UI limits typed numbers to the same 15 digits and displays values with at most 15 significant digits, switching to
exponent notation below 10<sup>−6</sup> (a typed `0.0000001` reads `1E-7` once it moves to the expression line) and
at 10<sup>15</sup>, with one exception: integers up to 2<sup>53</sup>, which the API returns exactly, are shown in
full, so `999999999999999 + 2` displays `1,000,000,000,000,001`. Hiding the last digit would make the next
calculation disagree with the display. The two 15-digit limits are one constant on purpose: the digits that were
typed read back unchanged, and a non-integer result is shown at the precision the API rounded it to, not rounded a
second time.

### Math-domain edge cases

These are decided on the server and covered by `operation_test.go`:

- `0 ^ 0 = 1`, following `math.Pow` and the usual convention for calculators.
- `0 ^ negative` is `division_by_zero` rather than `+Inf`, because it is 1 ÷ 0<sup>|b|</sup>.
- A negative base with a non-integer exponent (`(-8) ^ 0.5`) is `undefined_result`: there is no real answer, and the
  API does not return complex numbers. `(-8) ^ 3 = -512` is fine.
- `a ÷ 0`, `0 ÷ 0` and `a ÷ -0` are all `division_by_zero`; IEEE 754 would answer ±Inf or NaN.
- Any NaN result is `undefined_result` and any ±Inf result is `result_out_of_range`, checked centrally after every
  operation, so a new operation cannot leak them.
- Underflow returns `0`, not an error: `1e-200 × 1e-200` is `0`.
- `-0` never leaves the server, in results or in echoed operands.
- Percentage is "a % of b" (`a × b ÷ 100`). When `a × b` overflows but the answer fits, it divides first, so
  `1e308 % of 50` is `5e307` instead of an overflow error.

### Math rules only on the server

The client validates shape, not math. Zod schemas check the request before it is sent (a known operation with the
right number of finite operands) and the response after it arrives (`invalid_response` if the server breaks the
contract). The client never checks for division by zero or a negative square root; it sends the request and
translates the server's answer. Duplicating domain rules in two languages invites drift. The only number handling on
the client is part of typing: the digit limit, the decimal point and the sign toggle, which negates the operand being
entered.

### Standard library only on the backend

The API uses `net/http`'s `ServeMux` with method patterns (`POST /api/v1/calculations`), `log/slog` for structured
logs, and `encoding/json/v2` for strict decoding (unknown and duplicate fields rejected). Since Go 1.22 the router
covers what a framework would add for one endpoint, and the standard library has no upgrade churn and no supply
chain. Tests use only `testing` and `httptest`. The cost is a few small hand-written pieces a framework would provide:
the middleware chain, request IDs, panic recovery, and replacing `ServeMux`'s plain-text 404/405 with problems.

### Package by feature, enforced by lint

See [Project structure](#project-structure). The rules are checked by `npm run lint` and golangci-lint rather than
left to review, so a wrong import fails the gate. The one backend rule that is a convention only is that domain files
inside a feature do not import `net/http`.

### Frontend logic as a pure state machine

The keypad behavior is `calculatorMachine.ts`: `transition(state, event)` returns the next state and, when a
calculation must run, a command. It has no React and no I/O, so every key sequence is tested as plain function calls.
`useCalculator` wires it to the TanStack Query mutation and exposes a small view-model (`display`, `expression`,
`errorCode`, `isPending`, `press`) that both the on-screen keypad and the keyboard hook feed. Each command carries a
request ID; a response whose ID is not the one currently awaited (after clear, or out of order) is ignored. The UI
components only render the view-model and call `press`.

Keyboard input is one `window` listener (`useCalculatorKeyboard`): digits, `.` or `,`, `+ - * /`, `^` for power, `%`,
`Enter` or `=`, `Backspace`, and `Escape` or `Delete` to clear. `Enter` means equals unless a button or link has
focus, where it keeps its native meaning and activates that control. A keyboard-only user who tabs to a key therefore
gets that key, and no other control on the page has to guard against the listener; `=` always means equals. Keys
clicked with a pointer give up focus, so typing after clicking behaves the same as typing from the start.

### Immediate-execution keypad, every calculation through the API

The calculator works like a pocket calculator, not an expression parser: `2 + 3 ×` evaluates `2 + 3` when `×` is
pressed and continues from `5`. There is no operator precedence and no parentheses. Square root applies immediately
to the number shown. So does `%`, which works like the Windows Calculator key: after `+` or `−` it turns the number
shown into that percent of the left operand (`150 + 25 %` shows `150 + 37.5`, and `=` gives 187.5); after `×`, `÷` or
`^` it turns it into a plain fraction (`150 × 25 %` is `150 × 0.25`); right after an operator it converts the left
operand shown (`150 + %` is `150 + 225`); with no operator it gives 0. Each case is still one `percentage` request to
the API (`[25, 150]`, `[25, 1]`, `[150, 150]`, `[25, 0]`). Each evaluation is one HTTP request, because the
exercise is a client/server calculator. The trade-off is latency: while a request is in flight every key except
clear is ignored, requests time out after 10 seconds, and failed calculations are not retried automatically. The server itself
answers in under a millisecond (`duration_ms` in the access log), so the delay is the network round trip; on a slow
link every key that evaluates waits for it.

Two keys depend on context. Minus pressed before any number is the number's sign, as on paper: `−` `5` types -5
and sends nothing, where `5` `−` subtracts. The `±` key changes the sign at any point. After a failed calculation the
error stays on screen with the expression that caused it, and the next key is applied in that same press to the
expression as it was before the failure: an operator applies to the operand still shown, `√` and `%` convert it, `±` changes its sign, and backspace edits it
when it was typed (a computed value is never edited digit by digit, here or elsewhere). Typing a number (a digit or the decimal point) replaces the operand shown and keeps the operator before
it: after `8 ÷ 0 =` fails, `2 =` calculates `8 ÷ 2`. Equals is the retry key (useful after a network error): it
sends the failed calculation again and puts the result where it was going, so after `150 + 25 %` times out, `=`
asks for the percentage again and shows `150 + 37.5`.

### Status light

A small LED on the calculator body, above the display, shows what the server is doing: green when it answers, amber
while a calculation is in flight, red when it does not answer, and unlit while there is no answer to go by (the
moment after load, mostly). The state comes from `useCalculatorStatus`, which combines the view-model's `isPending` with a TanStack Query
poll of `GET /api/v1/health`: every 10 seconds while healthy, every 3 seconds while failing so a recovery shows
quickly, never in a hidden tab, and again whenever the window regains focus or a calculation settles. A calculation
that gets no answer also drops a healthy answer, so the light goes unlit and then red instead of showing a stale
green while the server is rechecked; a light that is already red stays red. A check times out after 3 seconds and is
not retried; the next poll is the retry.

The health check and the calculation both run with `networkMode: 'always'`. TanStack Query's default parks requests
while the browser reports itself offline, but `navigator.onLine` describes the machine's network, not this server,
which is often on localhost. The request's own outcome is the only evidence the light uses, and a calculation
started offline fails with a visible error and does not wait silently for a reconnect.

`/api/v1/health` exists next to `/healthz` because the UI only talks to the `/api` prefix, the one path the Vite
proxy and a typical reverse proxy forward. Both return the same body; the API one adds `Cache-Control: no-store`.

### Single-origin deployment

The Go binary serves the SPA (`STATIC_DIR`) next to the API: files from the build, `index.html` for any extensionless
path so client-side routes survive a reload, and a 404 problem for a missing file with an extension, so a broken
script reference is not masked by HTML. Unknown `/api/...` paths can never fall through to the SPA. Vite's dev server
proxies `/api` the same way, so the browser always talks to one origin and there is no CORS configuration to get
wrong. Hashed files under `assets/` are served with `Cache-Control: immutable`, everything else with `no-cache`.

### One container image

The Dockerfile builds the SPA on `node:24-slim` (glibc, where the native binaries of Vite, Rolldown and Tailwind are
best supported), cross-compiles a static binary on `golang:1.27` (`CGO_ENABLED=0`, `-trimpath`, `-ldflags="-s -w"`),
and copies both onto `gcr.io/distroless/static-debian13:nonroot`. Distroless static has CA certificates, tzdata and a
non-root user and nothing else: no shell, no package manager. `scratch` would be smaller by a couple of megabytes but
would need those files copied by hand. Because there is no curl, the binary has an `api healthcheck` subcommand that
GETs `http://127.0.0.1:$PORT/healthz` and exits 0 or 1, which the `HEALTHCHECK` runs. Dependency manifests are copied
before sources and npm/Go caches are BuildKit cache mounts, so a source change does not reinstall dependencies. Base
images are pinned to major tags (Node 24 LTS, Go 1.27), not digests, which means rebuilds pick up patch releases.

### Internationalization

The app ships English and Brazilian Portuguese (`frontend/public/locales/<language>/<namespace>.json`), loaded on
demand. The language comes from a `?lng=` query parameter, then the last choice saved in `localStorage`, then the
browser. Numbers are formatted with `Intl.NumberFormat` for the active locale (`1,234.5` in English, `1.234,5` in
Portuguese), and both `.` and `,` on the keyboard type the decimal separator. Error codes map to translation keys, and
translation keys are type-checked against the English files.

### npm as package manager

npm ships with Node, so there is nothing extra to install. `package-lock.json` is committed and the image uses
`npm ci`.

### Known limitations and deliberate omissions

- No persistence, history or memory keys: each calculation is independent.
- No authentication, rate limiting or CORS. The service is meant to sit behind whatever provides those.
- No arbitrary-precision arithmetic; see [numbers](#numbers-float64-normalized-to-15-significant-digits).
- No operator precedence, parentheses or expression input; see the keypad model above.
- The race detector is not run natively on Windows because it needs cgo; the Docker command above runs it.
- No CI pipeline; the quality gates are run by hand.
- Health probes are logged like any request at `info`: one `GET /healthz` line every 10 seconds from the container
  check, and one `GET /api/v1/health` line from each visible browser tab every 10 seconds, after every calculation
  and whenever the window regains focus. `LOG_LEVEL=warn` hides them, along with every other non-5xx request line.
- The JavaScript is about 200 kB gzipped, nearly all of it dependencies (React, React Router, TanStack Query, Zod,
  i18next, Axios). They are split into two vendor chunks that stay cached across deploys; the app's own code is about
  12 kB gzipped.
- On screens shorter than about 600 px (for example 320×568) the page scrolls slightly; from 360×640 up the whole
  calculator fits without scrolling.
