# FastAPI (Python) Web Security Spec (FastAPI 0.128.x, Python 3.x)

Normative spec (MUST/SHOULD/MAY) for two uses: secure-by-default generation
and modification of FastAPI code, and security review / vulnerability hunting in existing
code. FastAPI runs on an ASGI server (e.g. Uvicorn) over Starlette + Pydantic,
so those layers are covered where they affect security. Per-rule insecure
patterns, detection hints, fixes, scanning greps, and sources live in the
detail files at the end; open them when auditing.

## Boundaries (must follow)

- Never request, output, log, or commit secrets (API keys, passwords, private
  keys, session cookies, signing keys, database URLs with credentials).
- Never "fix" security by disabling protections: weakening auth, permissive
  CORS, skipping signature checks, disabling validation or TLS verification,
  or `allow_origins=["*"]` with credentials.
- Audit findings are evidence-based: file paths, code snippets, config values.
- If a protection might exist in infrastructure (reverse proxy, WAF, CDN,
  service mesh), report it as "not visible in app code; verify at
  runtime/config", not as absent.
- CORS is not an auth mechanism; it only affects browsers. CSRF defenses apply
  when the browser automatically attaches credentials (cookies); they are
  usually not relevant for purely header-token APIs.

## Operating modes

- **Generation (default).** Follow every MUST; follow every SHOULD unless the
  user explicitly says otherwise. Prefer safe-by-default APIs and proven
  libraries over custom security code. Introduce no new risky sinks: shell
  execution, unsafe deserialization, dynamic eval, untrusted template
  rendering, unsafe file serving, unsafe redirects, arbitrary outbound fetching.
- **Passive review (always on while editing).** Notice violations in
  touched/nearby code even without a scan request; mention them with a brief
  explanation and safe fix.
- **Active audit (explicit scan/audit/hunt request).** Search the codebase
  systematically in the audit order in the detection detail file, and report
  in the finding format below.

## Definitions

**Untrusted input** (attacker-controlled unless proven otherwise): query and
path parameters; JSON bodies including nested fields; headers including
`Host`, `Origin`, `X-Forwarded-*`; cookies including session cookies; file
uploads; WebSocket messages, query params, and handshake headers; data from
external systems (webhooks, third-party APIs, message queues); persisted user
content that originated from users.

**State-changing request:** creates/updates/deletes data, changes auth or
session state, triggers side effects (purchase, email, webhook), or initiates
privileged actions.

**Finding format** — for each issue: Rule ID; Severity (Critical / High /
Medium / Low); Location (file + function/route + lines); Evidence (exact
code/config snippet); Impact (what could go wrong, who can exploit it); Fix
(safe change, minimal diff preferred); Mitigation (defense in depth if an
immediate fix is hard); False-positive notes (what to verify if uncertain).

## Production baseline

No debug tracebacks or auto-reload in production; production ASGI
configuration (workers, timeouts, resource controls); Host header validation
(TrustedHostMiddleware or equivalent); CORS disabled unless explicitly needed,
then strict and least-privilege; auth enforced consistently via dependencies;
secure cookie flags and CSRF addressed if cookies/sessions are used; request
size and multipart limits at the edge, validated in app as needed; dependencies
patched promptly, especially Starlette/python-multipart, which have a history
of DoS and traversal advisories.

## Rules

Severity is the audit severity; conditions in parentheses scope it.

### Deployment and app configuration

- **FASTAPI-DEPLOY-001 (High if production).** No auto-reload/watch mode in
  production (`--reload`, `reload=True`, `fastapi dev`), including in Docker,
  Procfile, and systemd entrypoints. Run a production process model (multiple
  workers where appropriate) with stable settings. Reload is fine locally;
  flag only a production entrypoint.
- **FASTAPI-DEPLOY-002 (Critical).** Debug mode off in production
  (`FastAPI(debug=True)` / Starlette `debug=True` exposes internals). Generic
  errors to clients, details logged internally; treat any client-visible
  stack trace as sensitive.
- **FASTAPI-OPENAPI-001 (Medium; High for sensitive/internal apps).** Should disable
  `/docs`, `/redoc`, `/openapi.json` in production for public-facing services
  (`docs_url=None`, `redoc_url=None`, `openapi_url=None`) unless there is an
  explicit need; if enabled, protect them (auth, network allowlist,
  internal-only routing). Docs exposure amplifies information disclosure;
  obscurity is not a control.
- **FASTAPI-HOST-001 (Low).** Should validate the Host header in production
  (TrustedHostMiddleware or edge equivalent, strict allowed-hosts list).
  Never trust `Host` (via `request.url`/`base_url`) for security-sensitive
  decisions or external URLs such as password-reset and callback links
  without validation.
- **FASTAPI-PROXY-001 (High when behind a proxy).** Configure forwarded-header
  trust correctly: Uvicorn proxy headers only behind a known proxy, with
  `forwarded_allow_ips` restricted to that proxy. Never blindly trust
  `X-Forwarded-*` from the open internet, or base "is secure / is internal /
  client IP" on forwarded headers without trust boundaries. Keep Host
  allowlisting behind proxies.
- **FASTAPI-HEADERS-001 (Medium).** Set security headers in app or at the edge:
  `X-Content-Type-Options: nosniff`; clickjacking protection
  (`X-Frame-Options` and/or CSP `frame-ancestors`) if HTML is served;
  `Referrer-Policy` and `Permissions-Policy` as appropriate. If not visible
  in app code, flag "verify at edge".
- **FASTAPI-CORS-001 (Medium; High misconfigured with credentials).** CORS off
  if unneeded. If needed: explicit origin allowlist (never reflect arbitrary
  origins or `allow_origin_regex=".*"`), restricted methods and headers, and
  never credentialed requests combined with wildcard origins
  (`allow_origins=["*"]` + `allow_credentials=True`).
- **FASTAPI-LIMITS-001 (Low).** Enforce request size limits at the edge and
  validate in app where needed; scrutinize multipart/form-data (unbounded
  buffering is a historical DoS vector) with size/field-count controls; should
  rate limit or throttle expensive endpoints per IP/user.

### Authentication, authorization, sessions

- **FASTAPI-AUTH-001 (High).** Authentication as a dependency (or router-level
  dependency on a protected `APIRouter`) so protected endpoints cannot forget
  it. Default deny for privileged routers/endpoints; explicitly mark truly
  public routes. Scattered per-handler checks (`if user is None: raise ...`)
  are the failure mode.
- **FASTAPI-AUTH-002 (High).** Token auth should use the
  `Authorization: Bearer <token>` header, not query parameters. No secrets in
  query strings when avoidable (tokens, reset links containing long-lived
  secrets, API keys; `?token=`, `?api_key=` leak via logs, referrers,
  caches); rotate and
  shorten lifetimes; sensitive values in POST bodies.
- **FASTAPI-AUTH-003 (Critical).** Passwords hashed with a strong, slow scheme
  (Argon2id, bcrypt) via an established library — never plaintext, reversible
  encryption, fast hashes (MD5/SHA1/SHA256) without a password KDF, or
  hand-rolled hashing. Never return password hashes. Migrate with a
  re-hash-on-login upgrade path.
- **FASTAPI-AUTH-004 (High).** JWT validation strict: signature verified,
  algorithm allowlist enforced (no `verify_signature: False`, no `alg=none` or
  algorithm confusion), `exp` validated, `iss`/`aud` too in multi-service or
  multi-tenant systems. Payloads are client-readable: no secrets in them.
- **FASTAPI-AUTHZ-001 (High).** Authorization per object whenever a resource
  is reached by a user-controlled identifier (path/query/body): ownership,
  ACL, or tenant-boundary check. Authorization per property via response
  shaping, so admin-only and internal fields are not exposed.
- **FASTAPI-SESS-001 (High, only if TLS).** Production HTTPS session cookies:
  `Secure`, `HttpOnly`, `SameSite=Lax` (or `Strict` if UX allows).
  `Secure`/`https_only=True` (Starlette `SessionMiddleware`) only when TLS is
  configured — set conditionally on production mode (e.g. a
  `SESSION_COOKIE_SECURE` toggle) so local HTTP testing works. Cross-site
  cookies (`SameSite=None`) need documented CSRF implications and compensating
  controls. Prefer short lifetimes for high-privilege sessions.
- **FASTAPI-SESS-002 (High).** Signed session cookies are readable, not
  encrypted: store only an opaque session ID or non-sensitive state in the
  cookie; tokens, PII, and other secrets stay server-side (unless encrypted
  server-side).
- **FASTAPI-CSRF-001 (High).** Cookie-authenticated state-changing endpoints
  (POST/PUT/PATCH/DELETE) must be CSRF-protected, preferably synchronizer
  tokens or well-reviewed middleware, with Origin/Referer, SameSite, and Fetch
  Metadata as defense in depth. Never use GET for state-changing actions. Not
  applicable to `Authorization`-header auth.

### Validation, responses, templates

- **FASTAPI-VALID-001 (Medium, especially for APIs that write to DB).**
  Schema-driven request parsing: should use Pydantic models, not arbitrary
  `dict`/`Any`; should reject unexpected fields where appropriate on write
  endpoints to prevent mass assignment (`Model(**payload)` /
  `db.update(**payload)` from raw `await request.json()` is the bad pattern).
  Validate and normalize identifiers (IDs, email, URLs) before access control
  or side effects.
- **FASTAPI-RESP-001 (Medium).** Explicit `response_model`s with only intended
  fields, especially for user, auth, and billing objects; separate
  create-input, db/internal, and public-output schemas. Returning ORM objects
  or internal dicts leaks fields like `password_hash` and `is_admin`.
- **FASTAPI-XSS-001 (High if HTML is served).** Template auto-escaping on;
  never mark untrusted content safe or render raw user HTML; sanitize with a
  trusted sanitizer only if user HTML is absolutely required; deploy a CSP
  when serving HTML with user content. For pure JSON APIs XSS is usually a
  client concern, but error and docs pages may still render HTML.
- **FASTAPI-SSTI-001 (Critical).** Never render templates containing
  user-controlled template syntax, including template-from-string
  (`Environment.from_string`, `Template(...)`) fed by request, DB, uploads, or
  admin input. Prefer non-executable substitution; untrusted templates, if
  truly unavoidable, require a sandboxed environment, strict allowlists, and
  isolation, assuming sandbox escapes are possible.

### Files and uploads

- **FASTAPI-FILES-001 (High).** Never pass user-controlled paths to
  `FileResponse`/filesystem calls without strict validation and a safe base
  directory; prefer opaque IDs mapped to server-side paths. Keep Starlette
  updated for `StaticFiles` (path-traversal history). Never serve user uploads
  as executable/active content (HTML/JS/SVG inline) from a static root without
  safe handling; use attachment downloads where appropriate.
- **FASTAPI-FILES-002 (Low, if affected versions and file serving is enabled).** Treat `Range`-header handling on
  `FileResponse`/`StaticFiles` as a DoS surface: keep Starlette patched
  against file-serving DoS, and add edge caching/rate limiting for file
  endpoints where appropriate.
- **FASTAPI-UPLOAD-001 (Medium).** Uploads: size limits at app and edge; type
  validation by allowlist and content checks, not extension only;
  should use server-generated random filenames, never the user-supplied name as storage
  path; potentially active formats served as downloads unless explicitly
  intended; scanning/quarantine if applicable.

### Injection, outbound requests, redirects, WebSockets, supply chain

- **FASTAPI-INJECT-001 (High).** SQL only via parameterized queries or an ORM
  that parameterizes; never string concatenation, f-strings, or `%`
  interpolation with untrusted input.
- **FASTAPI-INJECT-002 (Critical to High).** Avoid shell execution with
  untrusted input; prefer library APIs. If subprocess is necessary: args as a
  list, never `shell=True` with attacker-influenced strings (`os.system`,
  `bash -c` with user data), strict allowlists for variable parts, `--`
  separator where supported.
- **FASTAPI-SSRF-001 (Medium; High in cloud/VPC).** Outbound requests to
  user-provided URLs are high risk (less so for small standalone projects,
  most on a LAN or co-hosted services): allowlist hosts/domains, block
  localhost/private/link-local ranges and cloud metadata endpoints, http/https
  only, timeouts set, redirects carefully controlled, egress controls where
  possible. URL preview/import/webhook-tester features are the usual sink.
- **FASTAPI-REDIRECT-001 (Low).** Validate redirect targets from untrusted
  input (`next`, `redirect`, `return_to`): same-site relative paths or
  allowlisted domains only, safe default otherwise.
- **FASTAPI-WS-001 (Medium to High).** Authenticate WebSocket connections for
  any non-public channel during the handshake (token or session; WebSockets
  provide no auth inherently), authorize per action/message, validate Origin
  for browser clients, rate limit message frequency and connection attempts,
  close idle/abusive connections. Query-string tokens need leakage/rotation
  consideration.
- **FASTAPI-SUPPLY-001 (Low).** Should pin and regularly update security-critical
  dependencies (FastAPI, Starlette, Uvicorn, Pydantic, python-multipart,
  auth/JWT libraries) and respond to advisories promptly; file-serving and
  multipart dependencies are security-sensitive. Check requirements, lockfiles,
  container images, and runtime for actual installed versions, and add
  regression tests around affected behavior. Historical Starlette fixes:
  StaticFiles traversal CVE-2023-29159 (0.27.0), multipart DoS CVE-2024-47874
  (0.40.0), FileResponse Range DoS CVE-2025-62727 (0.49.1).

## Detail Files

- `~/workspace/custom-skills/code_security_review/fastapi-audit-detection-detail.md`
  — audit order, per-rule insecure patterns, detection hints and fixes, and
  high-signal scanning greps. Open with `muse.read` when auditing existing
  code or applying a rule above.
- `~/workspace/custom-skills/code_security_review/fastapi-security-sources-detail.md`
  — primary sources accessed 2026-01-27: FastAPI/Starlette/Uvicorn/Pydantic
  docs, OWASP cheat sheets and API Top 10, WSTG, Jinja sandbox, and the three
  Starlette advisories. Open with `muse.read` when a rule needs its source.
