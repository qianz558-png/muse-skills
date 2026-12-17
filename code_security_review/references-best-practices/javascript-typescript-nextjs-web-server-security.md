# Next.js (TypeScript/JavaScript) Web Security Spec (Next.js 16.1.x, Node.js 20.9+)

A security spec for (1) secure-by-default generation of new Next.js backend code (Route Handlers, API Routes, Server Actions, Proxy/Middleware) and (2) security review / vulnerability hunting in existing Next.js repos. Requirements are normative ("MUST/SHOULD/MAY"); each rule gives the required practice, the insecure pattern, and the fix. Detection patterns, audit order, finding format, and sources are in the detail file below.

## 0) Boundaries (MUST FOLLOW)

- MUST NOT request, output, log, or commit secrets (API keys, passwords, private keys, session cookies, OAuth tokens, `process.env` dumps, database URLs with credentials).
- MUST NOT "fix" security by disabling protections (origin checks, CORS relaxed to `*`, skipped authz, cookie flags off, CSP off because it's "hard").
- MUST give evidence-based findings: file paths, code snippets, configuration values.
- MUST treat uncertainty honestly: a protection that might exist in infrastructure (reverse proxy, CDN, WAF, platform headers) is "not visible in app code; verify at runtime/config".
- MUST assume all request-facing server code is reachable by attackers unless there is a clearly enforced auth boundary (not just "the UI doesn't link to it").
- MUST treat TypeScript types as non-security boundaries: types do not validate runtime input.

## 1) Operating modes

- **Generation (default):** follow every MUST; follow SHOULDs unless the user explicitly says otherwise; prefer safe-by-default APIs and proven libraries over custom security code; avoid introducing risky sinks (dynamic code execution, unsafe redirects, serving user files as HTML, SSRF URL fetchers, building SQL strings).
- **Passive review (always on while editing):** notice violations of this spec in touched/nearby code, even without a scan request; mention them briefly with a safe fix.
- **Active audit (explicit scan request):** search systematically and report in the finding format in the detail file, in its audit order (deployment → config/proxy → auth → CSRF → XSS → cache → files → injection → SSRF → redirects → CORS/headers).

## 2) Definitions

**Untrusted input** (attacker-controlled unless proven otherwise): Route Handler `context.params`, search params, `request.headers`/`request.cookies`, `request.json()`/`formData()`/`text()` bodies, `headers()`/`cookies()` values, Pages Router `req.query`/`req.cookies`/`req.body`, anything from external systems (webhooks, third-party APIs, queues), and persisted user content from the DB.

**State-changing request:** creates/updates/deletes data, changes auth/session state, triggers side effects (purchase, email, webhook), or initiates privileged actions. Server Actions are invoked via network requests and can mutate state — treat them as state-changing public endpoints.

## 3) Production baseline (MUST in production)

- Run `next build` + `next start` (or managed-platform equivalent) with `NODE_ENV=production`, never `next dev` (different error/reporting behavior, not designed for production exposure). Next.js defaults `NODE_ENV` from the command; verify the runtime environment.
- Self-hosting on the public internet: put a reverse proxy/edge layer (e.g. nginx) in front for malformed requests, slow attacks, payload size limits, rate limiting.
- Set baseline security headers globally (CSP, `X-Content-Type-Options`, clickjacking defense) and secure auth/session cookie attributes (NEXT-HEADERS-001, NEXT-SESS-001).
- Keep server-only code and secrets out of client bundles; `NEXT_PUBLIC_*` variables are public, browser-exposed, and inlined at build time (NEXT-SECRETS-001/002).
- Cookie `Secure`: set only in production. Over local HTTP dev, omit it — decide conditionally on production mode, with an override like `SESSION_COOKIE_SECURE` to disable it when testing over HTTP.

## 4) Rules

### NEXT-DEPLOY-001 — No `next dev` in production (High if production)
MUST use production build/runtime for any public deployment; `NODE_ENV=development`, dev start commands, or publicly exposed debug endpoints in production are findings. Local dev is fine; managed Next.js hosting providers handle this. Fix: `next build` in CI, `next start` at runtime, `NODE_ENV=production`.

### NEXT-SUPPLY-001 — Supported, patched Next.js (High; Critical if known-vulnerable)
MUST run a version line under Next.js's LTS/support policy and apply security updates promptly; published advisories are urgent upgrade signals. EOL versions or pins to vulnerable ranges are findings. Versions older than these floors are vulnerable to "react2shell" (CVE-2025-66478): 15.0.5, 15.1.9, 15.2.6, 15.3.6, 15.4.8, 15.5.7, 16.0.7. Fix: upgrade; add a dependency-update process and CI checks.

### NEXT-SECRETS-001 — Secrets never committed or browser-exposed (High; Critical if client-exposed)
MUST store secrets in environment variables or a secret manager; MUST NOT commit `.env*` files. `NEXT_PUBLIC_API_KEY`/`_SECRET`/`_DATABASE_URL` and rendering/returning `process.env` values are findings. Fix: server-only env vars (no `NEXT_PUBLIC_` prefix), `.env*` ignored, secrets injected at deploy time, rotate leaked keys.

### NEXT-SECRETS-002 — Server/client boundary is a security boundary (High)
MUST NOT import server-only modules (DB clients, admin SDKs, secret-reading code) into Client Components or shared modules both sides import. SHOULD use server-only patterns (dedicated DAL, `lib/server/*` imported only from Route Handlers, Server Components, Server Actions) and treat boundary violations as security bugs; add a server-only guard and/or tests.

### NEXT-AUTH-001 — Authn/authz enforced server-side for every protected action (High)
MUST enforce in server code for Route Handlers, API Routes, and Server Actions, with least-privilege checks (role/resource ownership) per action. Client-side checks (hidden UI, client route guards) as the only protection, and sensitive handlers/actions with no session verification, are findings. Fix: centralized auth helpers called in every protected endpoint/action.

### NEXT-AUTH-002 — Proxy/Middleware auth must not leave coverage gaps (High)
If Proxy/Middleware does auth checks, its `matcher` MUST cover every route needing protection, including `/api/*`; for auth, running Proxy on all routes is recommended. Matchers covering only "pages", or denylist matchers missing alternative request forms (framework-internal variants, RSC navigations), are auth-bypass risks. Proxy is for optimistic checks, not a complete authorization system by itself. Fix: allowlist protected prefixes or run Proxy globally with internal allow/deny logic; test that unauthenticated requests to protected routes are denied.

### NEXT-CSRF-001 — Cookie-authenticated state-changing endpoints MUST be CSRF-protected (High)
Applies only when cookies carry auth; header/token auth has no CSRF risk. Server Actions get Next.js Origin/Host comparison — do not disable or weaken it; extra trusted origins (e.g. a trusted proxy domain) go in `allowedOrigins` as a strict allowlist, never `['*']`, broad wildcards, or reflected Origin. Route Handlers (an "escape hatch" needing application-level security decisions) and API Routes need explicit protection (tokens and/or strict Origin/Referer + SameSite + custom headers). Using GET to change state is a finding. Fix: CSRF tokens for cookie-auth endpoints; `SameSite=Lax`/`Strict` when compatible but never as the sole defense; strict Origin validation for JSON APIs. XSS defeats CSRF protections — this does not replace XSS prevention.

### NEXT-SESS-001 — Session cookie attributes in production (Medium)
Over production HTTPS, auth/session cookies MUST set `Secure: true` (conditional per §3), `HttpOnly: true`, `SameSite: 'Lax'` (recommended) or `'Strict'` if compatible. `SameSite: 'none'` only when cross-site cookies are truly needed, and then `Secure` is mandatory. `secure: false` in production or `httpOnly: false` on auth cookies are findings. Fix at the auth/session layer; avoid wide cookie `domain` unless subdomain-wide cookies are explicitly needed.

### NEXT-SESS-002 — Bounded, fixation/replay-resistant sessions (Low)
SHOULD set bounded lifetimes appropriate to the app (short for privileged sessions, refresh with rotation) and rotate session IDs on login and privilege changes. MUST NOT store sensitive secrets in client-readable storage, including unencrypted cookies; access/refresh tokens in non-HttpOnly cookies or `localStorage`, and "remember me forever" for privileged roles without extra controls, are findings. Store only opaque session IDs in cookies; keep sensitive material server-side.

### NEXT-INPUT-001 — Runtime input validation is mandatory (High)
MUST validate and normalize all attacker-controlled input at runtime (schemas, type checks, bounds), including Server Action arguments (treat as hostile) and Pages Router `req.body` (typed `any`). Trusting body shape, or passing `params.id`/`searchParams` straight into DB queries or file paths, are findings. Fix: schema validation (zod/yup/valibot), reject invalid input with 4xx, validate IDs as strict types (UUID/int) with length/charset limits.

### NEXT-HEADERS-001 — Essential security headers, in app or at the edge (Low)
SHOULD set CSP (NEXT-CSP-001), `X-Content-Type-Options: nosniff`, clickjacking defense (CSP `frame-ancestors` and/or `X-Frame-Options`), and `Referrer-Policy`/`Permissions-Policy` when appropriate; cookies per NEXT-SESS-001. No headers anywhere, unintended iframing, or sniffable content types are findings; if not visible in app code, flag "verify at edge/CDN". Fix: set centrally (Proxy/Middleware), consistently across routes.

### NEXT-CSP-001 — CSP to reduce XSS impact; prefer nonces (Medium)
SHOULD deploy a CSP, ideally with nonces for scripts, per Next.js guidance (nonce generation, header applied via Proxy/headers). `script-src` matters most; other directives can generally be omitted for ease of development. MUST NOT loosen CSP as a "fix" (e.g. `script-src 'unsafe-inline'`) without explicit risk acceptance. Missing CSP on apps displaying user-generated HTML/markdown, or CSP broadly enabling inline scripts/eval, are findings. CSP is defense-in-depth, not a replacement for output encoding and sanitization.

### NEXT-XSS-001 — Prevent reflected/stored XSS (High)
MUST rely on React's default escaping; MUST NOT insert untrusted HTML without sanitization. High-risk sinks: `dangerouslySetInnerHTML`/`__html:` with user content, user strings rendered into `<script>` tags or event-handler attributes, markdown renderers allowing raw HTML unsanitized, user content returned as `Content-Type: text/html`. Fix: render user content as text where possible; otherwise sanitize with a well-maintained sanitizer and strict allowlists; serve uploaded HTML as attachment or transform it; add CSP.

### NEXT-ACTION-001 — Server Actions are public endpoints (High; Critical if privileged)
MUST apply Route Handler controls: authn/authz (NEXT-AUTH-001), input validation, CSRF/origin protections, rate limiting for sensitive actions. Assuming actions are "not reachable" or "internal", and overly broad `allowedOrigins` added to "make it work", are findings. Fix: wrap actions with a fail-closed authz helper; keep `allowedOrigins` minimal and audited.

### NEXT-ACTION-002 — No secret leakage via action closure/binding (Medium; High if important secrets)
Treat closed-over Server Action values as sensitive and design intentionally: they are encrypted/signed, but values passed through `.bind` are not encrypted — never `myAction.bind(null, process.env.SECRET)` or bind sensitive tokens/IDs that must not be client-influenced, and don't log action arguments containing secrets. A stable Server Action encryption key across deployments is a secret: store securely, never commit/log it. Fix: fetch secrets server-side inside the action; keep arguments minimal and validated.

### NEXT-CACHE-001 — No data leaks via static rendering or shared caching (High; Critical if cross-user)
MUST NOT statically generate or shared-cache pages/endpoints returning user-specific or sensitive data. Route Handlers aren't cached by default, but GET handlers can opt into caching/static behavior — not for per-user data. Treat `use cache` as potentially cross-user unless proven private; don't cache per-user DB results in shared caches. `export const dynamic = 'force-static'` on a user-data route is a finding. Fix: mark sensitive routes dynamic, set `Cache-Control: no-store`/`private` on sensitive responses; if caching is truly needed, key by user identity in a user-private cache.

### NEXT-FILES-001 — Uploads validated, stored, and served safely (Medium)
MUST enforce size limits at the edge and in app logic; validate type by allowlist and content checks, not extension alone; store outside `public/` (anything there is served as static content); serve potentially active formats as `Content-Disposition: attachment` unless explicitly intended. Accepting arbitrary types and serving them inline, user-supplied filenames as storage paths, and writing to `public/uploads/` are findings. Fix: object store (S3/GCS) or safe directory outside static roots, random server-side filenames, metadata stored separately.

### NEXT-PATH-001 — No path traversal or unsafe file access (High)
MUST NOT use user-controlled strings as filesystem paths or read arbitrary files from request parameters; validate and normalize identifiers, use allowlists and safe base directories. `fs.readFile(searchParams.get('path'))` and `path.join(base, userPath)` without normalization + boundary checks are findings. Fix: opaque IDs mapping to server-side stored paths; enforce resolved paths stay within the intended base directory; disallow `..` when creating URLs.

### NEXT-SSRF-001 — Restrict outbound requests to user-influenced URLs (Medium; High in internal networks)
Mostly applicable to cloud/LAN deployments or other HTTP services on the same box; some features (webhooks) unavoidably need outbound calls. Any server-side `fetch()` to a user-provided URL is high-risk: SHOULD allowlist destinations, block localhost/private/link-local ranges and cloud metadata endpoints, MUST restrict protocols to `http:`/`https:`, SHOULD set strict timeouts and limit redirects. "URL preview" endpoints fetching arbitrary URLs are findings. Fix: parse the URL, enforce scheme and hostname allowlist, re-resolve DNS/IP to block private ranges, `AbortSignal` timeouts.

### NEXT-REDIRECT-001 — No open redirects, including auth flows (Low)
MUST validate redirect targets from untrusted input (`next`, `redirect`, `returnTo`); SHOULD allow only same-site relative paths; absolute URLs only against an allowlist; scheme must be `http`/`https`, never `javascript:`. Unchecked `redirect(searchParams.get('next'))` is a finding. Fix: prefer relative paths; reject protocol-relative (`//evil.com`) and non-allowlisted absolute URLs; fall back to a safe default (home/dashboard).

### NEXT-CORS-001 — CORS explicit and least-privilege (Medium; High with credentials)
If CORS isn't needed, MUST keep it disabled (Next.js API Routes set no CORS headers by default — same-origin). If enabled: MUST allowlist trusted origins (no reflecting arbitrary `Origin`), never combine broad origins with credentialed requests, SHOULD restrict methods and headers. `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true` is a finding. Ensure cookies aren't exposed cross-origin unless necessary and reviewed.

### NEXT-WEBHOOK-001 — Verify webhook authenticity on the raw body (Medium)
MUST verify signatures over the raw request body, not a re-serialized parsed object (`JSON.stringify(req.body)` can change formatting). Accepting webhooks with no signature verification and no allowlist is a finding. Fix: disable automatic body parsing only for those routes, read raw bytes safely, verify, then parse.

### NEXT-INJECT-001 — No SQL injection (High)
MUST use parameterized queries or an ORM that parameterizes; MUST NOT build SQL by concatenation/template strings with untrusted input. Fix: prepared statements/ORM query APIs; validate and coerce types before querying.

### NEXT-INJECT-002 — No OS command injection (Critical to High)
MUST avoid executing OS commands with attacker-controlled input. If subprocess is necessary: args as an array, never a single shell string; MUST NOT use `shell: true` with attacker-influenced strings; SHOULD allowlist any variable component. `exec("convert " + filename)`, `spawn("bash", ["-c", userInput])`, `spawn(userInput, ...)` are findings. Fix: library APIs instead of shell; hard-coded commands, validated parameters, `--` to separate flags where supported.

### NEXT-INJECT-003 — No dynamic code execution or unsafe deserialization (High to Critical)
MUST NOT use `eval`, `new Function`, or `vm.runIn*` on untrusted strings. Deserializing complex formats (YAML, XML, custom serialization) is risky: use safe parsers (safe YAML schema) and strict schemas. Fix: remove dynamic execution; safe interpreters or strict parsers; validate and constrain input.

### NEXT-LOG-001 — Logging must not leak secrets (Medium)
MUST NOT log `Authorization` headers, cookies/session tokens, request bodies containing credentials, or environment/configuration dumps (`console.log(req.headers)` in auth endpoints, `console.log(process.env)`). SHOULD use structured logging with redaction; log only what's needed. Safe error messages to clients; detail stays server-side (NEXT-ERROR-001).

### NEXT-ERROR-001 — Errors must not leak implementation details in production (Low)
MUST NOT expose stack traces or internal error details to end users in production (`err.stack` in JSON, detailed exceptions to unauthenticated users); ensure production-mode error behavior, which differs from dev. Fix: generic client messages; log details server-side with redaction.

### NEXT-PROXY-001 — No header smuggling or unsafe forwarding in Proxy/Middleware (Medium)
MUST NOT forward attacker-controlled `x-forwarded-*` headers without a trusted proxy chain, nor forward `Authorization`/cookies to unrelated outbound services; blindly cloning all request headers into an outbound `fetch()` and trusting `x-forwarded-host`/`host` for sensitive absolute URLs are findings (see NEXT-HOST-001). Fix: allowlist forwarded headers explicitly; validate hostnames before building callback URLs or redirects.

### NEXT-HOST-001 — Host/Origin-derived URLs must be allowlisted (Medium)
MUST NOT generate security-sensitive absolute URLs (password reset, OAuth callback, email verification links) from unvalidated `Host`/`x-forwarded-host` headers. Fix: configured canonical origin (e.g. `APP_ORIGIN=https://example.com`), hostname allowlist, fail closed. Server Action Origin/Host matching is part of CSRF mitigation — do not weaken it (NEXT-CSRF-001).

### NEXT-DOS-001 — Rate limiting and resource controls for abuse-prone endpoints (Medium; size limits MUST, throttling SHOULD)
SHOULD rate-limit/throttle login, password reset, signup, expensive Server Actions, and webhook ingestion; MUST enforce request size limits (including justifying any raised `serverActions.bodySizeLimit`); self-hosting relies on the reverse proxy for additional protection (§3). Unthrottled auth endpoints and expensive actions callable without auth or frequency limits are findings. Fix: edge rate limiting plus app-level user/IP throttles; job queues for heavy work, returning 202 when appropriate.

## Detail Files

- `~/workspace/custom-skills/code_security_review/nextjs-audit-detail.md` — audit order, finding format, untrusted-input surfaces, grep-level scanning heuristics for every rule, and sources (accessed 2026-01-27). Open with `muse.read` for an active scan, when writing up findings, or when checking a source.
