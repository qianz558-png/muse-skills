# Next.js Audit Detail

Expanded detection material for `references-best-practices/javascript-typescript-nextjs-web-server-security.md`. Open this for an active scan, when writing up findings, or when checking sources. The main spec holds the normative rules.

## Audit order (active scan)

1. Deployment entrypoints and environment (Dockerfiles, `package.json` scripts, hosting config).
2. Next.js config (`next.config.*`), Proxy/Middleware, routing patterns.
3. Authentication, sessions, cookies.
4. CSRF protections and state-changing endpoints (Server Actions, Route Handlers, API Routes).
5. XSS (React + CSP) and unsafe HTML rendering.
6. Cache/data-leak hazards (static rendering + caching + "use cache").
7. File handling (uploads/downloads) and path traversal.
8. Injection classes (SQL/ORM misuse, command execution, unsafe deserialization).
9. Outbound requests (SSRF).
10. Redirect handling (open redirects).
11. CORS and security headers.

## Finding format

For each issue: Rule ID; Severity (Critical/High/Medium/Low); Location (file + function/route + lines); Evidence (exact code/config snippet); Impact (what could go wrong, who can exploit it); Fix (safe change, prefer minimal diff); Mitigation (defense-in-depth if immediate fix is hard); False-positive notes (what to verify if uncertain).

## Untrusted input, by surface

App Router: `context.params`, search params (`request.url`, `new URL(request.url).searchParams`), `request.headers`, `request.cookies`, `await request.json()`, `await request.formData()`, `await request.text()`, and `headers()`/`cookies()` values in Server Components/Server Functions.
Pages Router: `req.query`, `req.cookies`, `req.body` in `pages/api/*`.
Plus anything from external systems (webhooks, third-party APIs, message queues) and persisted user content (DB rows) that originated from users.

## Scanning heuristics (high-signal patterns)

- Production misconfig: `next dev`, `NODE_ENV=development`, dev-only start commands in `package.json`, Docker `CMD`, Procfile, platform start command, Kubernetes/PM2/systemd entrypoints; debug/dev-only endpoints exposed publicly; missing `NODE_ENV` in infra. Only flag dev mode as a production entrypoint; local dev is fine. Managed Next.js hosting providers handle this.
- Secrets: `.env`/`.env.local`/`.env.production` committed (check git history for `.env` content, `DB_PASS=`, `API_KEY=`, `SECRET=`); `NEXT_PUBLIC_` on sensitive names (`NEXT_PUBLIC_API_KEY`, `NEXT_PUBLIC_SECRET`, `NEXT_PUBLIC_DATABASE_URL`); `process.env` in `"use client"` modules, UI components, or shared `lib/` modules; DB clients (`pg`, `mysql2`, `mongoose`, `prisma`, admin SDKs) imported from `components/` or other client paths; `process.env` values rendered into HTML or returned from API routes.
- Auth coverage: enumerate `app/**/route.ts` and `pages/api/**`; grep `"use server"` and review every exported action for auth checks, especially DB writes and admin actions triggered by query params/form submits; inspect `proxy.ts`/`middleware.ts` `matcher` against the full route set including `app/api/**` and `pages/api/**` — static assets and Next internals excluded only intentionally. Add integration tests: request a protected route without auth and assert denial.
- CSRF: cookie-auth POST/PUT/PATCH/DELETE with no token/origin checks; `serverActions.allowedOrigins` broad, `['*']`, or reflecting Origin; GET requests that change state.
- Cookies/sessions: cookie-setting sites (`cookies().set(...)`, `Set-Cookie`, auth-library config); `secure: false` in production, `httpOnly: false` on auth cookies, `sameSite: 'none'` without clear need, wide `domain`; auth-library expiration/rotation config; `localStorage.setItem('token'...)` and non-HttpOnly token cookies.
- Input: endpoints accepting JSON/form input without schema validation; `req.body.` and `await request.json()` without validation; `params.id`/`searchParams` passed straight into DB queries or file paths.
- Headers/CSP: `Content-Security-Policy` setting and its directives; `next/script` nonce when CSP requires it; `response.headers.set(...)` in Proxy/Middleware. If headers are not visible in app code, flag "verify at edge/CDN".
- XSS: `dangerouslySetInnerHTML`, `__html:`, string concatenation building HTML, markdown renderers allowing raw HTML, user content returned with `Content-Type: text/html`, "render HTML"/"preview" features.
- Caching/data leak: `dynamic = 'force-static'`, `revalidate`, `use cache`, `cacheLife`, `unstable_cache` around user-specific data; cached/static GET Route Handlers returning anything but public data; `cookies()`/`headers()` (dynamic APIs) removed in ways that make a sensitive route static.
- Files/path: `formData()`/multipart parsing, `fs.writeFile`, storage SDKs, any write path under `public/` (e.g. `public/uploads/`), user-supplied filename as storage path, download endpoints serving user files inline or as `text/html`; `fs.` and `path.join`/`path.resolve` fed by request params (e.g. `fs.readFile(request.nextUrl.searchParams.get('path'))`, `path.join(base, userPath)` without normalization + boundary checks).
- SSRF: `fetch(` in server code — trace where the URL comes from; "webhook tester", "preview", "import from URL" features; `await fetch(req.query.url)`, `await fetch((await request.json()).url)`.
- Redirect: `redirect(` in Server Components/Actions, `NextResponse.redirect`, `res.redirect(`, `NextResponse.redirect(new URL(req.nextUrl.searchParams.get('to')!, req.url))` fed by `next`/`redirect`/`returnTo`/`to` params without checks.
- CORS: `Access-Control-Allow-Origin`, `cors` middleware/wrappers, preflight `OPTIONS` handlers; `*` with `Access-Control-Allow-Credentials: true`; reflecting `Origin` unvalidated.
- Webhooks/limits: webhook endpoints (`/api/webhook`, `app/api/**/webhook`) verifying over `JSON.stringify(req.body)` instead of raw bytes, or with no signature verification/allowlist; API routes with `bodyParser: false` and no raw-body verification; `serverActions.bodySizeLimit` raised without justification.
- Injection: `SELECT`/`INSERT`/`UPDATE`/`DELETE` strings with interpolation (``db.query(`SELECT * FROM users WHERE id = ${id}`)``, `"WHERE name = '" + user + "'"`); `child_process`, `exec`, `spawn`, `shell: true` (`exec("convert " + filename)`, `spawn("bash", ["-c", userInput])`, `spawn(userInput, ["foo"])`); `eval(`, `new Function`, `vm.`, `require(` with non-literals, `js-yaml`/XML parsers/custom serializers on untrusted input (e.g. `eval(req.body.code)`, YAML parsed with a non-safe schema); trace untrusted input (`params`, `searchParams`, `req.query`, `req.body`, `request.json()`) into DB calls.
- Logging/errors: `console.log(`, `logger.info(`, `debug(` in server routes/actions logging headers/cookies/body/`process.env`; `res.status(500).json(err)`, `return Response.json(err)`, `err.stack` in responses.
- Proxy/host: `headers()`/`request.headers` used for URL building; `.get('host')`, `.get('x-forwarded-host')`; blindly cloning all request headers into outbound `fetch()`; Proxy/Middleware header rewrites; auth email-link generation from unvalidated host (e.g. `const base = "https://" + request.headers.get("host")`).
- DoS: login/password-reset/signup, expensive Server Actions, webhook ingestion, "send email"/"charge"/"generate report" flows with no throttling.
- Dependencies: `next` version in `package.json`/lockfiles vs support policy and advisories.

Always confirm: data origin (untrusted vs trusted), sink type (HTML/DOM, SQL, subprocess, files, redirect, outbound HTTP), and protective controls present (schema validation, allowlists, middleware/proxy checks, authz helpers, edge protections).

## Sources (accessed 2026-01-27)

Primary framework documentation (Next.js):

- Installation (system requirements / Node version) — https://nextjs.org/docs/app/getting-started/installation
- Route Handlers — https://nextjs.org/docs/app/getting-started/route-handlers
- API Routes (Pages Router) — https://nextjs.org/docs/pages/building-your-application/routing/api-routes
- Environment Variables — https://nextjs.org/docs/pages/guides/environment-variables
- Data Security — https://nextjs.org/docs/app/guides/data-security
- Content Security Policy — https://nextjs.org/docs/app/guides/content-security-policy
- Proxy — https://nextjs.org/docs/app/getting-started/proxy
- `serverActions.allowedOrigins` and `serverActions.bodySizeLimit` — https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions
- `cookies()` — https://nextjs.org/docs/app/api-reference/functions/cookies
- `headers()` — https://nextjs.org/docs/app/api-reference/functions/headers
- Self-hosting (reverse proxy guidance) — https://nextjs.org/docs/pages/guides/self-hosting
- Support policy (supported versions/LTS) — https://nextjs.org/docs/support-policy

Next.js security guidance and advisories:

- How to think about security in Next.js — https://nextjs.org/blog/security-nextjs-server-components-actions
- GitHub Security Advisory: Next.js DoS via Server Components / Server Actions (CVE-2026-23864) — https://github.com/advisories/GHSA-fq29-rrrv-cq2m
- Security update — https://nextjs.org/blog/security-update
- react2shell, CVE-2025-66478 — https://nextjs.org/blog/CVE-2025-66478

General web security references (recommended baseline):

- OWASP Cheat Sheet Series (CSRF, Session Management, XSS Prevention, SSRF Prevention, File Upload, HTTP Headers) — https://cheatsheetseries.owasp.org/

Footnote URLs as cited in the original spec: [1] https://nextjs.org/docs/app/getting-started/route-handlers · [2] https://nextjs.org/docs/app/getting-started/deploying · [3] https://nextjs.org/docs/pages/building-your-application/routing/api-routes · [4] https://nextjs.org/docs/app/api-reference/functions/headers · [5] https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions · [6] https://nextjs.org/blog/security-nextjs-server-components-actions · [7] https://nextjs.org/docs/pages/guides/environment-variables · [8] https://nextjs.org/docs/pages/guides/self-hosting · [9] https://nextjs.org/docs/app/api-reference/functions/cookies · [10] https://nextjs.org/blog/next-16 · [11] https://github.com/vercel/next.js/security/advisories/GHSA-9g9p-9gw9-jx7f (DoS in Image Optimizer) · [12] https://nextjs.org/docs/pages/guides/authentication
