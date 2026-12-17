# FastAPI audit detail: insecure patterns, detection, fixes

Detail for `references-best-practices/python-fastapi-web-server-security.md`.
Open when auditing existing code or when a rule in the main spec needs its
detection hints and remediation. Rule IDs and severities match the main spec.

## Audit order (active audit)

1. App entrypoints / deployment scripts / Dockerfiles / Procfiles / Helm/terraform.
2. ASGI server configuration (Uvicorn/Gunicorn), proxy settings, debug/reload settings.
3. FastAPI app configuration (docs exposure, middleware, trusted hosts, CORS).
4. Authn/Authz design (dependencies, JWT/session handling, password storage).
5. Cookie/session usage + CSRF (if cookies are used).
6. Input validation and output shaping (Pydantic models, mass assignment, excessive data exposure).
7. Template rendering and XSS/SSTI (if HTML is served).
8. File handling (uploads + downloads), StaticFiles, Range support.
9. Injection classes (SQL, command execution, unsafe deserialization).
10. Outbound requests (SSRF), redirect handling, WebSockets security.

For every candidate finding confirm: data origin (untrusted vs trusted),
sink type (SQL/subprocess/files/template/http/redirect/ws), protective
controls present (validation, allowlists, middleware, edge controls), and
installed dependency versions vs vulnerable ranges.

## Per-rule detection and fix

### FASTAPI-DEPLOY-001 (High if production) — no auto-reload in production
- Insecure: `uvicorn ... --reload`, `reload=True`, Docker/Procfile/systemd
  commands running `--reload` in production.
- Detect: search `--reload`, `reload=True`, `watchfiles`, `fastapi dev`,
  "development" run scripts; check Docker CMD/ENTRYPOINT, Procfile, systemd
  units, shell scripts. Reload is fine locally; flag only a production entrypoint.
- Fix: remove reload in production; run Uvicorn/Gunicorn with stable settings
  and explicit worker configuration.

### FASTAPI-DEPLOY-002 (Critical) — debug off in production
- Insecure: `FastAPI(debug=True)` / Starlette `debug=True`, env toggles enabling
  debug in production, server/log config exposing tracebacks to end users.
- Detect: search `debug=True`, `DEBUG = True`, env flags mapped to debug;
  review exception middleware and error handlers.
- Fix: debug only in local dev/test; generic error responses to clients,
  details logged internally.

### FASTAPI-OPENAPI-001 (Medium; High in sensitive/internal apps) — docs disabled or protected
- Insecure: publicly reachable `/docs`, `/redoc`, `/openapi.json` for
  internal/admin APIs, on the production hostname without access control.
- Detect: `FastAPI(docs_url=..., redoc_url=..., openapi_url=...)` or defaults;
  reverse-proxy routing and allowlists.
- Fix: `docs_url=None`, `redoc_url=None`, `openapi_url=None` in prod, or
  restrict at the edge (auth, network allowlist, internal-only routing).
  Docs exposure is an information-disclosure amplifier, not obscurity protection.

### FASTAPI-AUTH-001 (High) — auth via dependencies, consistently
- Insecure: per-route ad-hoc auth checks scattered through handlers; mixed
  protected/unprotected endpoints with no clear policy.
- Detect: enumerate routers/endpoints, check protected ones include
  `Depends(...)`/`Security(...)`; search `if user is None: raise ...` in handlers.
- Fix: authentication in a dependency attached to the router/endpoint;
  centralize at router boundaries (protected `APIRouter`); default deny for
  privileged routes, explicitly mark truly public ones.

### FASTAPI-AUTH-002 (High) — standard auth transports, no secrets in URLs
- Insecure: `?token=...`, `?api_key=...`, `?auth=...` as primary auth;
  long-lived tokens in URLs (leak via logs, referrers, caches).
- Detect: parameter names `token`, `api_key`, `key`, `secret`, `password`;
  security schemes using query API keys without justification.
- Fix: `Authorization: Bearer <token>` header; rotate/shorten lifetimes;
  POST bodies for sensitive values.

### FASTAPI-AUTH-003 (Critical) — strong password hashing
- Insecure: plaintext passwords, reversible encryption as primary protection,
  fast hashes (SHA256/MD5/SHA1) without a password KDF, password hashes in
  API responses.
- Detect: persisted `password=` fields; `hashlib.md5/sha1/sha256` on passwords;
  response models with password/hash fields.
- Fix: Argon2id or bcrypt via an established library (never roll your own);
  re-hash-on-login upgrade path when migrating.

### FASTAPI-AUTH-004 (High) — strict JWT validation, no secrets in payload
- Insecure: `jwt.decode(..., options={"verify_signature": False})`,
  `alg=none` / algorithm confusion, secrets (API keys, passwords) in payload.
- Detect: search `jwt.decode`, `python-jose`, `PyJWT`, `verify_signature`;
  missing `exp` validation or long expirations.
- Fix: validate signature, algorithm allowlist, `exp`, and `iss`/`aud` where
  multi-service or multi-tenant. Payload is client-readable: identifiers and
  non-sensitive claims only.

### FASTAPI-AUTHZ-001 (High) — per-object and per-property authorization
- Insecure: `GET /users/{id}` returning the record without checking the caller
  may access that `id`; response models with internal fields (roles,
  permissions, billing data, password hashes).
- Detect: endpoints accepting IDs (path/query/body) — trace the authz check;
  compare response models for public vs internal fields.
- Fix: object-level checks (ownership, ACLs, tenant boundaries); dedicated
  response models with only allowed fields.

### FASTAPI-SESS-001 (High, only if TLS) — secure cookie attributes
- Fix: set the secure attributes from the main spec; `Secure` conditional on
  production TLS (e.g. a `SESSION_COOKIE_SECURE` toggle so local HTTP testing
  works); short lifetimes for high-privilege sessions.
- Insecure: session cookies without Secure/HttpOnly; `SameSite=None` on
  authenticated state-changing endpoints without CSRF protection.
- Detect: `SessionMiddleware(` parameters (`https_only`, `same_site`);
  `set_cookie(` flags.

### FASTAPI-SESS-002 (High) — no secrets in signed session cookies
- Signed ≠ encrypted: cookie session data is client-readable. Store only an
  opaque session ID or non-sensitive state; sensitive state server-side.
- Insecure: access/refresh tokens or PII in cookie session payloads.
- Detect: `request.session[...] =` / `session[...] =`; what is stored, and
  whether `SessionMiddleware` or another cookie session mechanism is used.

### FASTAPI-CSRF-001 (High) — CSRF protection for cookie auth
- Applies only to cookie-based auth; `Authorization`-header auth is usually
  not CSRF-relevant. Protect all state-changing endpoints
  (POST/PUT/PATCH/DELETE) relying on cookies.
- Insecure: cookie-authenticated state change with no CSRF validation; GET
  used for state-changing actions.
- Detect: non-GET routes + whether cookies authenticate them; CSRF token
  generation/verification or middleware.
- Fix: synchronizer-token pattern or well-reviewed middleware (not hand-rolled);
  defense in depth: Origin/Referer checks, SameSite, Fetch Metadata.

### FASTAPI-VALID-001 (Medium) — schema-driven validation, no mass assignment
- Insecure: `payload = await request.json()` then `Model(**payload)` or direct
  DB writes from `payload`; write models silently accepting unknown fields.
- Detect: `await request.json()`, `request.body()`, `dict`/`Any`-typed bodies,
  `db.update(**payload)`, `Model(**payload)` with unfiltered input.
- Fix: explicit Pydantic models with allowlisted fields; reject extras on
  write endpoints; validate/normalize identifiers (IDs, email, URLs) before
  access control or side effects.

### FASTAPI-RESP-001 (Medium) — no excessive data exposure
- Insecure: returning ORM objects/dicts with internal columns; DB model reused
  as response model (`password_hash`, `is_admin`, …).
- Detect: `return user` where `user` is an ORM instance; missing
  `response_model` on endpoints returning sensitive resources.
- Fix: explicit response models; separate create-input / db-internal /
  public-output schemas.

### FASTAPI-XSS-001 (High if HTML is served) — XSS in HTML/templates
- Insecure: user content rendered into HTML without escaping/sanitization;
  auto-escaping disabled; raw-HTML features on untrusted data; unquoted attributes.
- Detect: template rendering and string concatenation building HTML; unsafe
  filters/constructs in templates.
- Fix: auto-escaping on; trusted sanitizer only if user HTML is absolutely
  required; CSP when serving HTML with user content. Pure JSON APIs: XSS is
  usually a client concern, but error/docs pages may still render HTML.

### FASTAPI-SSTI-001 (Critical) — never render untrusted templates
- Insecure: templates from user input or DB rendered in a normal Jinja
  environment; templates built dynamically from user-controlled strings.
- Detect: Jinja `Environment.from_string`, `Template(...)`; trace the template
  string's origin (request, DB, uploads, admin panels).
- Fix: non-executable templating (simple string substitution). If untrusted
  templates are truly required (rare, high-risk): sandboxed Jinja plus strong
  isolation and strict allowlists, assuming sandbox escapes are possible.

### FASTAPI-HEADERS-001 (Medium) — security headers
- Fix: set the headers from the main spec centrally (middleware) or via
  reverse proxy/CDN.
- Insecure: no security headers anywhere for HTML or sensitive APIs.
- Detect: header-setting middleware; reverse-proxy/CDN config. If not visible
  in app code, flag "verify at edge" rather than assuming absence.

### FASTAPI-CORS-001 (Medium; High misconfigured with credentials) — explicit, least-privilege CORS
- Insecure: `allow_origins=["*"]` with `allow_credentials=True`; reflecting
  `Origin` without validation; `allow_origin_regex=".*"` broadly.
- Detect: `CORSMiddleware` configuration; those three settings.
- Fix: disabled if unneeded; otherwise explicit origin allowlist, minimal
  methods/headers, credentials off unless required. Never combine credentialed
  requests with wildcard origins.

### FASTAPI-HOST-001 (Low) — Host header validation
- Insecure: no Host validation while generating external URLs (password-reset
  links, callbacks) from request host; arbitrary Host behind permissive proxies.
- Detect: `TrustedHostMiddleware` usage; logic using `request.url`,
  `request.base_url`, or host-derived values for external URLs.
- Fix: strict allowed-hosts list in production (`TrustedHostMiddleware` or
  edge equivalent); never trust `Host` for security-sensitive decisions
  without validation.

### FASTAPI-PROXY-001 (High when behind a proxy) — forwarded-header trust
- Insecure: proxy headers enabled broadly without restricting trusted proxy
  IPs; forwarded headers deciding "is secure" / "is internal" / "client IP"
  without trust boundaries.
- Detect: `--proxy-headers`, `--forwarded-allow-ips`; security-sensitive use
  of `request.client.host`, `request.url.scheme`,
  `request.headers["x-forwarded-for"]`.
- Fix: Uvicorn proxy headers only behind a known proxy, `forwarded_allow_ips`
  restricted to that proxy; keep Host allowlisting even behind proxies. Never
  blindly trust `X-Forwarded-*` from the open internet.

### FASTAPI-LIMITS-001 (Low) — request and multipart limits
- Insecure: arbitrarily large JSON bodies or multipart forms; multipart parsing
  without size/field-count controls (historical unbounded-buffering DoS).
- Detect: file-upload and `multipart/form-data` endpoints; missing proxy limits
  (nginx `client_max_body_size`, ALB limits) and app-level checks.
- Fix: strict body limits at edge and in app where needed; multipart
  constraints; rate limit / per-IP / per-user throttles on expensive endpoints;
  keep Starlette and python-multipart patched.

### FASTAPI-FILES-001 (High) — path traversal and static exposure
- Insecure: `FileResponse(request.query_params["path"])`;
  `StaticFiles(directory="uploads")` serving uploaded HTML/JS/SVG inline.
- Detect: `FileResponse(`, `StaticFiles(`, `open(` in routes; whether the path
  originates from untrusted input.
- Fix: opaque file IDs mapped to server-side paths; strict validation and safe
  base directories; untrusted content as attachment downloads; never serve
  uploads as executable/active content from a static root without safe handling;
  keep Starlette updated (StaticFiles traversal history).

### FASTAPI-FILES-002 (Low) — Range-header DoS on file serving
- Insecure: large files served by vulnerable Starlette versions; no rate
  limiting / CDN shielding for file endpoints.
- Detect: Starlette version vs affected range; `FileResponse`/`StaticFiles` uses.
- Fix: upgrade Starlette per advisory; edge caching/rate limiting where appropriate.

### FASTAPI-UPLOAD-001 (Medium) — upload validation, storage, serving
- Insecure: arbitrary file types served back inline; user-supplied filename
  used as storage path.
- Detect: upload handlers, where/how files are written, direct exposure of
  upload directories.
- Fix: size limits (app + edge); type allowlist + content checks (not extension
  only); server-generated random filenames; active formats served as downloads
  unless explicitly intended; scanning/quarantine if applicable.

### FASTAPI-INJECT-001 (High) — SQL injection
- Insecure: `f"SELECT ... WHERE id={user_id}"`,
  `"... WHERE name = '%s'" % user_input`.
- Detect: SQL keywords in Python strings near `.execute(...)`; untrusted data
  traced into DB calls.
- Fix: parameterized queries or an ORM that parameterizes; validate types first.

### FASTAPI-INJECT-002 (Critical to High) — OS command injection
- Insecure: `os.system(user_input)`, `subprocess.run(f"cmd {user}", shell=True)`,
  user strings into `bash -c` / `sh -c` / PowerShell.
- Detect: `os.system`, `subprocess`, `Popen`, `shell=True`; request/DB data
  traced into those calls.
- Fix: library APIs instead of shell. If unavoidable: args as a list, never
  `shell=True` with attacker-influenced strings, strict allowlists for variable
  parts, `--` separator where supported, hard-coded command.

### FASTAPI-SSRF-001 (Medium; High in cloud/VPC) — outbound requests
- Less important for small standalone projects; most important on a LAN or with
  other services on the same server.
- Insecure: `httpx.get(request.query_params["url"])`; URL preview/import/
  webhook-tester features accepting arbitrary URLs.
- Detect: `requests`, `httpx`, `urllib`, `aiohttp` calls with request/DB-derived
  URLs; endpoints named `fetch`, `preview`, `proxy`, `webhook`, `import`.
- Fix: strict URL parsing + host/domain allowlists; block localhost, private
  and link-local ranges and cloud metadata endpoints; http/https only; short
  timeouts; redirects disabled or carefully controlled; egress controls.

### FASTAPI-REDIRECT-001 (Low) — open redirects
- Insecure: `RedirectResponse(next)` with user-controlled `next`, `redirect`,
  or `return_to` and no validation.
- Detect: `RedirectResponse(` and redirect logic; source of the target.
- Fix: same-site relative paths or allowlisted domains only; safe default fallback.

### FASTAPI-WS-001 (Medium to High) — WebSocket auth and cross-site abuse
- Insecure: `@app.websocket(...)` accepting/trusting connections with no auth;
  query-string tokens without considering leakage/rotation; `ws://` in prod.
- Detect: `@app.websocket` / `websocket_endpoint`; auth before sensitive
  operations; origin checks, token parsing, per-connection authorization.
- Fix: authenticate during handshake (token or session) for any non-public
  channel; authorize actions/messages; validate Origin for browser clients;
  rate limit message frequency and connection attempts; close idle/abusive
  connections.

### FASTAPI-SUPPLY-001 (Low) — dependency and patch hygiene
- Detect: `requirements.txt`, lockfiles, container images, runtime versions;
  map upload/file-serving features to dependency versions.
- Fix: upgrade to patched versions; regression tests around affected behavior.
- Historical Starlette examples: StaticFiles path traversal CVE-2023-29159
  (fixed 0.27.0); multipart/form-data DoS CVE-2024-47874 (fixed 0.40.0);
  FileResponse Range-header DoS CVE-2025-62727 (fixed 0.49.1).

## Scanning heuristics (high-signal greps)

- Dev/debug: `--reload`, `reload=True`, `debug=True`, `FastAPI(debug=True)`
- Docs: `/docs`, `/redoc`, `/openapi.json`, `docs_url=`, `openapi_url=`
- Auth gaps: endpoints missing `Depends()`/`Security()`; routers without a
  consistent dependency boundary; tokens in query params (`token=`, `api_key=`, `key=`)
- Session/CSRF: `SessionMiddleware(`, `https_only`, `same_site`;
  POST/PUT/PATCH/DELETE with cookie auth and no CSRF checks
- Validation: `await request.json()`, direct DB writes from dicts, models accepting extras
- Exposure: ORM objects/dicts returned without `response_model`;
  password/role/internal fields in responses
- CORS: `CORSMiddleware`, `allow_origins=["*"]`, `allow_origin_regex=".*"`,
  `allow_credentials=True`
- Files: `FileResponse(` with user-controlled paths; `StaticFiles(` exposing uploads
- Uploads: `multipart/form-data` without size/field constraints; outdated
  Starlette/python-multipart
- Injection: SQL f-strings/concatenation into `.execute(...)`;
  `subprocess.*`, `shell=True`, `os.system`
- SSRF: `httpx.get/post`, `requests.*` with request/DB URL, no allowlist/timeouts
- Redirect: `RedirectResponse(next)` unvalidated
- WebSockets: `@app.websocket` without auth/origin checks; `ws://` in prod config
