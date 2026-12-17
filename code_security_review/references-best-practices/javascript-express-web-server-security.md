# Express (Node.js) Web Security Spec (Express 5.x / 4.19.2+, Node.js LTS)

For secure-by-default generation and for security review/vulnerability hunting. Normative MUST/SHOULD/MAY plus audit rules (bad patterns, detection, fixes).

## 0) Boundaries (MUST FOLLOW)

- MUST NOT request, output, log, or commit secrets (API keys, passwords, private keys, session secrets, cookies, tokens).
- MUST NOT "fix" security by disabling protections: weakening cookie flags, disabling CSRF for cookie-authenticated apps, permissive CORS, trusting proxy headers from the open internet, debug/stack traces in production, disabling TLS without a replacement.
- Audits MUST be evidence-based: file paths, snippets, config values, runtime assumptions. Protection possibly in infrastructure (proxy/gateway/WAF/CDN): report "not visible in app code; verify at runtime/config."
- Prefer vetted libraries/platform controls over rolling your own crypto/auth/session/CSRF. Express does not validate/handle user input automatically; that is the application's job.

## 1) Operating modes

- **Generation (default):** every MUST; every SHOULD unless the user says otherwise; safe-by-default APIs/proven libraries; no new risky sinks (shell, dynamic evaluation, unsafe redirects, user files as HTML, untrusted templates, unsafe paths, SSRF fetch endpoints).
- **Passive review (always on):** notice violations in touched/nearby code; mention with brief explanation + safe fix, even without a scan request.
- **Active audit (explicit scan/audit/hunt request):** systematically search for violations and report structured findings; audit order, heuristics, and finding format are in the detail file.

## 2) Definitions

**Untrusted input** (attacker-controlled unless proven otherwise): `req.params`; `req.query` (string/array/object depending on parsing); `req.body` (json/urlencoded/text/raw parsers); `req.headers`; `req.cookies`/`signedCookies`; upload metadata/filenames (`file.originalname`, `file.mimetype`); external-system data (webhooks, APIs, queues); persisted user content. With `trust proxy`, `req.ip`/`hostname`/`protocol` may derive from `X-Forwarded-*`, attacker-controlled if the proxy chain does not overwrite/remove them.

**State-changing request:** creates/updates/deletes data, changes auth/session state, triggers side effects (purchase, email, webhook), or initiates privileged actions.

## 3) Production baseline (minimum, MUST in production)

`helmet()`/CSP; `x-powered-by` disabled; custom 404/error handlers, no leaked stacks; deliberate cookies (non-default name, `Secure`/`HttpOnly`/`SameSite`, no secrets in cookie sessions, no MemoryStore); body limits; `trust proxy` matching topology, never blindly `true`; login brute-force/rate limits; audited dependencies.

## 4) Rules

### EXPRESS-INPUT-001 — Validate all user input (High)
MUST validate/normalize/type- and structure-check untrusted input before sensitive logic or sinks (DB, redirects, filesystem, HTML, shell); allowlists over blocklists; reject unexpected types/shapes in query/params/body. Bad: request objects straight into query builders/redirects/paths/templates; assuming `req.query.foo` is a string. Detect: trace untrusted-to-sink flows. Fix: schema validation at route boundaries (zod/joi/express-validator); normalize (integer IDs, reject arrays where scalar expected).

### EXPRESS-REDIRECT-001 — Prevent open redirects (Medium)
MUST validate targets from untrusted input (`next`, `return_to`, `url`); allowlist same-site relative paths (preferred) or strict domains; safe fallback. Bad: `res.redirect(req.query.next)`. Detect: `res.redirect(`/`location(`, trace source. Fix: `/`-relative only, disallow `//`/backslashes/encoded variants; cross-domain exact hosts over `https`. Keep Express updated (CVE-2024-29041).

### EXPRESS-HEADERS-001 — Helmet security headers (Medium)
SHOULD use `helmet()` early; realistic CSP (avoid `unsafe-inline`) where user content renders — `script-src` matters most, other directives can generally be omitted for ease of development; `nosniff`, clickjacking defense (`X-Frame-Options`/`frame-ancestors`), referrer policy. Bad: no headers in app or edge; CSP missing with user content; framing allows clickjacking. Detect: `helmet(`, CSP disabled, `res.setHeader(`; check nginx/CDN else flag "verify at edge." Fix: `helmet()` with CSP, frame protection, `noSniff`.

### EXPRESS-FINGERPRINT-001 — Reduce fingerprinting (Low, defense-in-depth)
SHOULD `app.disable('x-powered-by')`; custom 404 and error handlers instead of distinct defaults. Bad: default `X-Powered-By: Express`, default 404/error formatting or stack traces in production. Detect: search the disable call; check middleware tail for 404 (`app.use((req,res)=>...)`) and error handler (`app.use((err,req,res,next)=>...)`); check `NODE_ENV`. Fix: disable header; 404 handler; error handler logging server-side, generic client messages.

### EXPRESS-COOKIE-001 — Secure cookie attributes (Medium)
Auth/session cookies MUST set: `Secure` only in production with TLS (not local HTTP dev; conditional on production mode, override such as `SESSION_COOKIE_SECURE` for HTTP testing); `HttpOnly`; deliberate `SameSite` (`Lax` baseline, `Strict` if compatible, `None` only with `Secure` + justified cross-site need). SHOULD avoid broad `domain`; bounded expiry suited to risk/UX (`res.cookie()` defaults follow RFC 6265). Bad: missing `HttpOnly`/`Secure` in production; `SameSite=None` + cookie-auth state changes without CSRF. Detect: `res.cookie(`, `Set-Cookie`, session `cookie: {...}`. Fix: set centrally in session/cookie middleware.

### EXPRESS-SESS-001 — Non-default session cookie name (Low, defense-in-depth)
SHOULD override the default name (not `connect.sid` with `express-session`); use a generic name such as `sessionId` absent a compatibility reason; avoid accidental name sharing across apps on one domain. Detect: `express-session` config without `name:`. Fix: `name: 'sessionId'`.

### EXPRESS-SESS-002 — Production-safe session storage and lifecycle (High)
MUST NOT use `MemoryStore` in production, including by omission (missing `store` defaults to it). Secrets outside source control, rotated safely; SHOULD regenerate on login/privilege change (fixation); MUST NOT store secrets in client-readable cookie sessions (serialized into cookie, visible to client; keep small/non-secret). Bad: MemoryStore/no store; hard-coded `secret: 'keyboard cat'`; tokens/PII in `cookie-session`. Detect: `express-session`, `MemoryStore`, `secret:`, `req.session =`. Fix: Redis/DB store; env/secret-manager secrets; `req.session.regenerate(...)` on login.

### EXPRESS-CSRF-001 — CSRF-protect cookie-authenticated state changes (High)
Bearer-token auth without cookies: classic CSRF does not apply. Otherwise MUST protect all cookie-authenticated state-changing endpoints (POST/PUT/PATCH/DELETE); tokens are the typical baseline. Origin/Referer, Fetch Metadata, SameSite, custom headers are defense-in-depth, not a full replacement unless explicitly designed/justified; at minimum require a custom header if form tokens are impractical (second-strongest). Bad: unprotected cookie-auth state changes; GET state changes; user-controlled checks. Detect: non-GET/HEAD routes + cookie gate + CSRF middleware — JSON APIs too. Fix: CSRF tokens, Origin/Referer checks, SameSite.

### EXPRESS-CORS-001 — Explicit, least-privilege CORS (Medium; High with credentials)
If CORS is not needed, MUST keep it disabled. If needed: MUST allowlist trusted origins (never reflect arbitrary `Origin` unvalidated); MUST NOT combine broad origins with `Access-Control-Allow-Credentials: true`; SHOULD restrict methods, headers, exposed headers. Bad: `Access-Control-Allow-Origin: *` with credentials; reflecting all origins; permissive CORS globally when only a subset needs it. Detect: search `cors(`, `Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`; check cookie auth on cross-origin endpoints. Fix: strict origin allowlist, credentialed requests only for intended origins, per-route-group config.

### EXPRESS-PROXY-001 — Correct `trust proxy` (Medium; High if IP-based auth)
Behind a proxy/LB, MUST set `trust proxy` to match the real chain; never blindly `true` unless proxy header rewriting is fully controlled; last trusted proxy MUST overwrite/remove `X-Forwarded-For/Host/Proto` (else client IP/hostname/protocol are spoofable). Bad: `true` exposed/behind unknown proxies; security or rate-limit decisions on spoofable `req.ip`/`protocol`/`hostname`. Detect: `app.set('trust proxy'`, nginx/LB rewriting, uses of `req.ip`/`ips`/`protocol`/`hostname`. Fix: hop count, IP/subnet list, or custom function; proxies overwrite forwarded headers.

### EXPRESS-BODY-001 — Body size and parsing limits (Low)
SHOULD set explicit limits: `express.json({ limit })` (default 100kb; `req.body` is untrusted, validate it), `express.urlencoded({ limit, parameterLimit, depth })`; enable only needed parsers, do not parse large bodies on all routes; enforce limits at proxy/gateway too. Bad: no explicit limits, global parsers where only some routes need bodies, very high `parameterLimit` (DoS). Detect: inspect parser calls; review upload/webhook endpoints for special needs. Fix: conservative defaults, per-route-group overrides.

### EXPRESS-INPUT-002 — HTTP parameter pollution / type confusion (Medium)
MUST treat `req.query` values as potentially multi-valued (array/object); SHOULD reject ambiguous multi-valued parameters for security-sensitive fields (`role`, `isAdmin`, `redirect`, `amount`, `userId`); consider explicit parsing/dedicated middleware. Bad: `if (req.query.admin)` without type checks (arrays/objects coerce truthy); passing `req.query` into ORM/NoSQL query objects. Detect: security-sensitive comparisons on `req.query.*` assuming strings. Fix: enforce string-only where required, reject arrays/objects; normalize/document query parsing (simple vs extended).

### EXPRESS-XSS-001 — Prevent reflected/stored XSS (High)
MUST escape untrusted HTML output (autoescaping, no bypass); no unescaped/unsanitized injection; SHOULD CSP where user content renders; keep `res.locals` free of user input unless validated/escaped (docs warn; meant for e.g. CSRF tokens). Bad: `res.send("<div>" + req.query.q + "</div>")`, template "safe" flags on untrusted HTML. Detect: `res.send(` + input, safe flags, `res.locals` assignments. Fix: autoescaping + validated data; rich text via trusted sanitizer allowlist; CSP.

### EXPRESS-TEMPLATE-001 — Never render untrusted templates/paths (Critical if attacker-controlled, proven)
MUST NOT render templates whose contents or path/name is influenced by untrusted input, nor load templates from user-controlled filesystem locations. "Email template editors," theme engines, CMS-like template storage are high-risk: sandbox and isolate. Bad: `res.render(req.query.view, data)` unallowlisted; rendering a string containing user input; templates from uploads directories. Detect: `res.render(` first argument from request/DB without allowlist; template-compilation APIs fed user content. Fix: allowlisted template names, fixed templates directory; strict sandboxing if user templates are required.

### EXPRESS-FILES-001 — Path traversal / unsafe file serving (High)
MUST NOT pass user-controlled paths to `res.sendFile()`/`res.download()`/filesystem APIs; SHOULD use `res.sendFile` with fixed `root` and strict options (deny dotfiles); MUST authorize before serving user-specific files. Bad: `res.sendFile(req.query.path)`, `res.download(req.params.file)` unrestricted; `..`, encoded traversal, absolute paths accepted. Detect: trace path origin in `sendFile`/`download`/`fs.readFile`/`createReadStream`. Fix: server-side identifier-to-path mapping (DB), not raw client paths; `root: <trusted_base_dir>`, `dotfiles: 'deny'`; strictly validate filename component.

### EXPRESS-STATIC-001 — Harden static serving; uploads are not active content (Medium; untrusted files without extension limits)
MUST NOT serve uploads from a public static directory as active content (HTML/JS/SVG) unless intended/sandboxed; known-inactive images may be safe if extensions are allowlist-validated. SHOULD deny/ignore dotfiles, avoid unintended indexes, cache immutable assets. Bad: `express.static('uploads')` with arbitrary uploads; uploaded HTML/SVG inline same-origin. Detect: static directories vs upload storage; `dotfiles`/`index`. Fix: uploads outside web root, controlled routes, safe `Content-Type`/`Content-Disposition: attachment`; `dotfiles: 'deny'|'ignore'`, `index: false` as desired.

### EXPRESS-UPLOAD-001 — Validate, store, and serve uploads safely (Low–Medium)
SHOULD enforce size limits (app + edge); MUST validate type by allowlist and content checks, not filename extension only; MUST store outside executable/static roots where possible; SHOULD generate server-side random filenames, never trust original names; MUST serve potentially active formats as download attachments unless explicitly intended. Bad: arbitrary types served back inline; `file.originalname` as storage path; missing size/type validation. Detect: multer/busboy/formidable `limits`; where files are written and how served; uploads under `public/` or a static root. Fix: allowlist validation + safe storage + safe serving.

### EXPRESS-INJECT-001 — SQL injection (High)
MUST use parameterized queries or an ORM/query builder that parameterizes; MUST NOT build SQL by concatenation/template literals with untrusted input. Bad: `` db.query(`SELECT * FROM users WHERE id = ${req.query.id}`) ``. Detect: grep `SELECT`/`INSERT`/`UPDATE`/`DELETE` in JS/TS; trace untrusted input into `.query(...)`/`.execute(...)`/raw SQL. Fix: placeholders or ORM APIs; validate types (integer IDs) first.

### EXPRESS-INJECT-002 — NoSQL / operator injection (High, app-dependent)
MUST validate types/schemas for query objects built from untrusted input; MUST prevent operator injection (`$ne`, `$gt`, `$where`) when user input merges into queries. Bad: `collection.find(req.body)`; `{ ...req.query }` or `Object.assign(query, req.body)` into Mongo queries. Detect: `find(`/`findOne(`/`aggregate(` with request-derived arguments. Fix: schema validation at boundary; construct query objects explicitly from validated fields only; consider defensive middleware.

### EXPRESS-CMD-001 — OS command injection (Critical–High by exposure; prove attacker control)
MUST avoid shell commands with untrusted input. If a subprocess is necessary: MUST NOT use `exec()`/`execSync()` with attacker-influenced strings or `shell: true` with attacker data; SHOULD use `spawn()` with an argument array and strict allowlists, executable hard-coded/allowlisted (never a user-supplied command name); SHOULD put user values after `--` where supported (flag injection). Bad: `exec(req.query.cmd)`, `` exec(`convert ${userPath} ...`) ``, `spawn('sh', ['-c', userString])`, `spawn(userString, ['foo'])`. Detect: search `child_process`, `exec(`, `execSync(`, `spawn(`, `fork(`; trace request/DB data into commands. Fix: implement in JavaScript or a library instead; if unavoidable, hard-code command, allowlist parameters.

### EXPRESS-SSRF-001 — Server-side request forgery (Medium; High in cloud/LAN)
Mainly cloud/LAN or other local HTTP services; webhooks may unavoidably need outbound requests. MUST treat user-URL fetches as high risk where private endpoints are reachable; SHOULD allowlist hosts, block localhost/private/link-local/metadata; MUST allow only `http`/`https` (not `file:`/`javascript:`); SHOULD timeouts + restricted redirects. Bad: `fetch(req.query.url)`, arbitrary-URL preview/import. Detect: fetch/axios/got/request with user/DB URLs; webhook testers/previewers/image fetchers. Fix: scheme/host allowlists, DNS/IP checks, timeouts, redirect policy, egress controls.

### EXPRESS-ERROR-001 — Errors must not leak details in production (Low)
SHOULD define a centralized error handler at the end of middleware; MUST NOT return stack traces, internal messages, or secrets to clients in production; SHOULD log server-side with redaction; ensure production settings/`NODE_ENV` so defaults do not leak; MUST NOT log or return secrets, env vars, sessions, or cookies in production error messages. Bad: returning `err.stack`; dev-only error middleware in production; `NODE_ENV` left development. Detect: final error handler present; search `res.status(500).send(err)`; check production env/startup scripts. Fix: generic client messages, details logged internally, production environment configured.

### EXPRESS-AUTH-001 — Brute-force protection on auth endpoints (Medium)
Highly application-specific: bring it to the user's attention; implement only if they ask, walking them through options. SHOULD rate-limit by consecutive failed attempts per username+IP and failed attempts per IP over a window (e.g., `rate-limiter-flexible`, `express-rate-limit`, or gateway policy). Bad: unlimited login attempts. Detect: auth endpoints without throttling/rate-limit middleware.

### EXPRESS-DEPS-001 — Dependency and patch hygiene (Medium/Low)
`npm audit` noise is common: focus on Express/extremely critical packages, ignore dev tools/bundlers. Never upgrade without user consent (may break code); inform instead. MUST keep Express maintained (no EOL majors); MAY audit in CI/maintenance; SHOULD pin via lockfiles, review majors. Bad: EOL Express, untriaged findings, unpinned auto-upgrading ranges. Detect: `package.json`/lockfiles, CI audit steps. Fix: approved upgrade to latest stable and apply patches; automated scanning.

### EXPRESS-DOS-001 — DoS protections (Low)
Deployment-dependent: proxy presence may be unclear — inform/recommend, do not configure uninitiated. SHOULD reverse proxy (caching/LB/filtering); MAY timeouts/connection limits (Slowloris); MUST handle server/socket errors without crashing. Bad: public defaults, no handlers, permissive timeouts, unlimited bodies. Detect: `createServer` timeouts, proxy config. Fix: explain proxy/timeouts, size limits, error handling.

### EXPRESS-NODE-INSPECT-001 — No Node inspector in production (Critical)
Confirm the finding is in the production path, not local debugging. MUST NOT run Node with `--inspect` (especially non-loopback) in production; `NODE_OPTIONS`/startup scripts MUST NOT enable it; firewall/debug locally only. Bad: `node --inspect=0.0.0.0:9229 app.js` in production; container/PM2/systemd enabling inspector. Detect: search `--inspect` in Dockerfiles, Procfiles, systemd units, PM2 configs, npm scripts; check `NODE_OPTIONS`. Fix: remove from production start commands.

### EXPRESS-NODE-HTTP-001 — No insecure HTTP parsing in production (High)
Confirm the production path, not local dev. MUST NOT use `insecureHTTPParser` in production; MAY normalize ambiguous requests at front-end proxies (request smuggling). Bad: HTTP server created with `{ insecureHTTPParser: true }`. Detect: search `insecureHTTPParser` in server creation. Fix: remove; spec-compliant parsing, normalize at the edge.

## Detail Files

- `~/workspace/custom-skills/code_security_review/javascript-express-audit-detail.md` — audit order, finding format, scanning heuristics (incl. TLS/internal-app note), source URLs (accessed 2026-01-27). Open with `muse.read` for an audit/scan or to cite a source.
