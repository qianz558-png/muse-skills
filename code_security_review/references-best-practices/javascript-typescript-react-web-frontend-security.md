# React (JavaScript/TypeScript) Web Security Spec (React 19.x, TypeScript 5.x)

Security spec for two jobs: **secure-by-default generation** of new React code and changes to existing code, and **security review / vulnerability hunting** in existing code (passive "notice while working" and active "scan and report"). Requirements are normative (MUST/SHOULD/MAY). Each rule below gives its severity and requirement in one line; insecure patterns, detection hints, and fixes live in the detail files at the end — open the matching one before writing a finding or code in that area.

## Boundaries (MUST FOLLOW)

- MUST NOT request, output, log, or commit secrets (API keys, OAuth client secrets, private keys, session cookies, JWTs, signing keys). Anything shipped to the browser is observable (view-source, devtools, proxies); client code and bundle env vars are never secret.
- MUST NOT "fix" security by disabling protections: turning off CSP, adding `unsafe-inline`/`unsafe-eval` without a documented constrained plan, disabling CSRF protection under cookie auth, widening CORS, skipping sanitization, or shipping "temporary" bypasses.
- Findings MUST be evidence-based: file paths, code snippets, configuration values.
- Uncertainty stays honest: a protection that might exist in infra (CDN/WAF/reverse proxy) is reported as "not visible in app code; verify via runtime headers / edge config".
- Any data crossing a trust boundary is attacker-influenced unless proven otherwise (see Untrusted input).

## Operating modes

**Generation (default).** Follow every MUST; follow every SHOULD unless the user explicitly says otherwise. Prefer safe-by-default APIs and proven libraries over custom security code. Introduce no new risky sinks: raw HTML insertion, direct DOM sinks like `innerHTML`, dynamic code execution, untrusted redirects/navigation, third-party script injection, unsafe token storage.

**Passive review (always on while editing).** Notice violations in touched/nearby code even without a scan request; mention them with a brief explanation and safe fix.

**Active audit (explicit scan request).** Search systematically; report in the finding format below. Audit in this order:

1. Entrypoints, build tooling (Vite/Webpack/CRA/Next), deployment and CDN/static-hosting config.
2. Secrets and configuration exposure (env vars, runtime config injection, source maps).
3. Rendering of untrusted data (XSS/DOM XSS): `dangerouslySetInnerHTML`, markdown/HTML renderers, URL attributes.
4. Direct DOM usage and dangerous JS execution (`innerHTML`, `eval`, `new Function`, `document.write`).
5. Auth and session patterns (token storage, cookies, CSRF, OAuth flows).
6. Network layer (fetch/axios wrappers, dynamic base URLs, credentialed requests, exfiltration).
7. Navigation and redirects (open redirects, `window.location`, `target=_blank`, `window.open`).
8. Third-party scripts/tags/analytics and integrity controls (CSP, SRI).
9. Service worker/PWA behavior (HTTPS, caching, update strategy).
10. Security headers (CSP, clickjacking, nosniff, referrer policy) in app or at the edge.

## Definitions

**Untrusted input** — attacker-controlled unless proven otherwise: URL-derived data (`window.location`, query, hash, route params); anything from `localStorage`/`sessionStorage`/IndexedDB, including app-written data (XSS or extensions can tamper); `postMessage` payloads; remote API, proxied-webhook, GraphQL, CMS, and feature-flag data; persisted user content (profiles, comments, rich text, markdown); third-party script/tag-manager output unless strongly controlled.

**State-changing request** — creates/updates/deletes data, changes auth/session state, triggers side effects (purchase, email, webhook), or initiates privileged actions. Via `fetch`/axios or forms; under cookie auth these are CSRF-relevant (REACT-CSRF-001).

**Finding format** — for each issue: Rule ID; Severity (Critical/High/Medium/Low); Location (file + component/function + lines); Evidence (exact snippet); Impact (what goes wrong, who can exploit); Fix (safe change, minimal diff preferred); Mitigation (defense-in-depth if immediate fix is hard); False-positive notes (what to verify if uncertain).

## Production baseline

- MUST ship a production build: minified, no dev-only overlays/tools, correct mode flags.
- MUST NOT embed secrets in shipped JS/HTML/CSS; build-time env vars are public (REACT-CONFIG-001). Source maps SHOULD be treated as sensitive: do not publish publicly, or only behind auth / to an error-reporting provider.
- SHOULD deploy CSP as XSS defense-in-depth, avoiding `unsafe-inline`/`unsafe-eval` unless strictly necessary and documented (REACT-CSP-001); SHOULD use SRI for CDN third-party script/style, or self-host (REACT-SRI-001); SHOULD enable clickjacking defense via CSP `frame-ancestors` and/or `X-Frame-Options` unless embedding is an explicit requirement (REACT-HEADERS-001).
- If rendering user-provided HTML/markdown/rich text, MUST sanitize before insertion and avoid raw DOM sinks (REACT-XSS-001, REACT-MARKUP-001).
- If using service workers/PWA, MUST serve over HTTPS with a safe caching/update strategy — they are powerful request/response proxies (REACT-SW-001).

## Rules

Several severities apply only when attacker control is proven, as noted. Detail (bad patterns, grep hints, fixes) is in the detail files.

- **REACT-CONFIG-001 — Critical if secrets exposed.** Never embed secrets in the client bundle; `REACT_APP_*`/`VITE_*`/`NEXT_PUBLIC_*` env vars are public. Move secrets server-side; backend mints short-lived scoped tokens if the browser must call third-party APIs.
- **REACT-XSS-001 — High, only if attacker-controlled HTML reaches it.** Avoid `dangerouslySetInnerHTML`; if unavoidable, sanitize with a proven sanitizer (e.g. DOMPurify, allowlist config), centralized and reviewed, plus CSP. Regex stripping is not sanitization.
- **REACT-XSS-002 — High when bypassed.** Render untrusted strings via JSX `{value}`/props (escaped by default); never build HTML strings from untrusted data and inject them. Every escape hatch is high-risk and needs review.
- **REACT-DOM-001 — High.** Avoid DOM injection sinks (`innerHTML`, `document.write`, `insertAdjacentHTML`, DOMParser-then-insert) even outside React; use `textContent` or React rendering.
- **REACT-URL-001 — High, only if attacker-controlled.** Allowlist schemes/hosts for untrusted URLs in `href`/`src`/navigation: typically `https:` (maybe `http:` on localhost) and relative paths; block `javascript:` and dangerous `data:` without specialized validation. Prefer same-site relative paths; fall back to a safe default.
- **REACT-MARKUP-001 — Medium.** Markdown/rich text from users or CMS is attacker-controlled: no raw HTML passthrough unless sanitized; prefer renderers that disallow raw HTML or sanitize output.
- **REACT-TT-001 — Low.** Consider Trusted Types with CSP: report-only first, then enforce; few centralized, reviewed policies; never pass-through policies for untrusted strings.
- **REACT-CSP-001 — Medium to High.** Deploy CSP in production (MUST if rendering untrusted content or integrating third-party scripts); avoid broad `unsafe-inline`/`unsafe-eval` and `script-src *`; nonces/hashes for inline; headers preferred, report-only then enforce.
- **REACT-SRI-001 — Low.** Third-party JS is arbitrary code in your origin: SRI + `crossorigin` for CDN assets, pin exact versions (never "latest"), prefer self-hosting critical code.
- **REACT-3P-001 — High.** Minimize and govern third-party JS/tag managers: know exactly what runs and why; review/pin/mirror, restrict data access, SRI + CSP, sandbox untrusted UI in iframes where possible.
- **REACT-AUTH-001 — Medium.** Avoid session IDs or long-lived tokens in Web Storage (one XSS exfiltrates them); prefer HttpOnly cookies (with CSRF strategy) or short-lived in-memory tokens, scoped and rotated.
- **REACT-CSRF-001 — High.** Cookie-authenticated state-changing requests MUST be CSRF-protected (synchronizer or double-submit token); SameSite is depth, not the sole defense. Not a concern without cookie auth. Never GET for state changes.
- **REACT-AUTHZ-001 — High if used as primary protection.** Frontend authorization is UX only; the server enforces every protected resource and action.
- **REACT-NET-001 — Medium to High.** No authenticated requests to attacker-controlled origins; avoid letting user input control scheme/host/port. Centralize clients with fixed/allowlisted `baseURL`, strict redirects, explicit `credentials`; strip credentials/Authorization for non-allowlisted destinations.
- **REACT-REDIRECT-001 — Medium.** Validate `next`/`returnTo`/`redirect`: same-site relative paths or strict trusted-origin allowlist, safe fallback otherwise. Open redirects feed phishing and undermine SSO/OAuth.
- **REACT-SW-001 — Medium.** Service workers: HTTPS (except localhost), no caching of sensitive authenticated responses unless designed and threat-modeled, versioned caches with old-cache removal and a clear update path.
- **REACT-HEADERS-001 — Medium.** App shell should set CSP, `X-Content-Type-Options: nosniff`, clickjacking protection, `Referrer-Policy`, `Permissions-Policy` as appropriate — and they must be set somewhere (app/CDN/edge), even if not in the repo.
- **REACT-POSTMSG-001 — Medium to High by capability.** Exact `targetOrigin` (not `*`); validate `event.origin` and message shape; never eval or HTML-insert payloads.
- **REACT-FILE-001 — Medium, High if stored-XSS possible.** Uploads/previews are potentially malicious: no inline rendering of uploaded HTML/SVG/active content unless sanitized and required; validate types client-side for UX, rely on server validation for security.
- **REACT-SUPPLY-001 — Low.** Lockfile with reproducible CI installs (`npm ci` or equivalent); audit dependencies regularly and respond quickly to advisories (React, routers, build tooling, sanitizers, auth libs); reduce install-script/typosquatting exposure.

## Scanning heuristics

High-signal patterns for an active scan:

- Raw HTML: `dangerouslySetInnerHTML`, `__html:`; markdown passthrough `rehype-raw`, `allowDangerousHtml`, `sanitize: false`.
- DOM sinks: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser`, `createContextualFragment`.
- Dangerous execution: `eval(`, `new Function(`, `setTimeout("`, `setInterval("`.
- Untrusted URLs/navigation: `href={` / `src={` with untrusted values; `window.location`, `location.href`, `window.open`, `navigate(`; params `next`, `returnTo`, `redirect`.
- Token storage: `localStorage.setItem` / `sessionStorage.setItem` / `getItem(` near `token`, `jwt`, `refresh`.
- CSRF coupling: `credentials: 'include'`, `withCredentials: true` on state-changing requests without CSRF headers.
- Secrets: `REACT_APP_`, `VITE_`, `NEXT_PUBLIC_`, `process.env.`, `import.meta.env.`; `apiKey`, `secret`, `client_secret` (report presence, never values).
- Third-party: `<script src=...>` in `public/index.html`, tag-manager snippets, dynamic script insertion.
- Service workers: `navigator.serviceWorker.register`, Workbox, custom `fetch` handlers.
- postMessage: `postMessage(` with `*`, missing `event.origin` checks.
- Supply chain: missing lockfile, CI `npm install` instead of `npm ci`, no audit step, risky `postinstall` scripts.

Before reporting, always confirm: data origin (untrusted vs trusted), sink type (React escape hatch vs DOM sink vs navigation vs storage), and protective controls present (sanitization, allowlists, CSP/Trusted Types, CSRF tokens, headers, governance).

## Detail Files

- `~/workspace/custom-skills/code_security_review/react-xss-rendering-detail.md` — REACT-XSS-001/002, REACT-DOM-001, REACT-URL-001, REACT-MARKUP-001, REACT-TT-001: bad patterns, detection, fixes. Open for raw HTML, DOM sinks, untrusted URLs, markdown, Trusted Types. Read with `muse.read`.
- `~/workspace/custom-skills/code_security_review/react-auth-network-detail.md` — REACT-AUTH-001, REACT-CSRF-001, REACT-AUTHZ-001, REACT-NET-001, REACT-REDIRECT-001, REACT-POSTMSG-001, REACT-FILE-001. Open for token storage, CSRF, authorization, outbound requests, redirects, postMessage, uploads. Read with `muse.read`.
- `~/workspace/custom-skills/code_security_review/react-platform-supply-detail.md` — REACT-CONFIG-001 (incl. source maps), REACT-CSP-001, REACT-SRI-001, REACT-3P-001, REACT-SW-001, REACT-HEADERS-001, REACT-SUPPLY-001. Open for secrets/env, CSP/SRI/headers, third-party scripts, service workers, dependencies/CI. Read with `muse.read`.
- `~/workspace/custom-skills/code_security_review/react-security-sources-detail.md` — primary sources (React, OWASP, MDN/W3C, CRA/Vite, OAuth, npm, DOMPurify) with URLs, accessed 2026-01-26. Open to check or cite a source. Read with `muse.read`.
