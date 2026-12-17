# React config, headers, third-party, service workers, supply chain — rule detail

Detail for `references-best-practices/javascript-typescript-react-web-frontend-security.md`. Open when a finding or new code touches secrets/env exposure, CSP/SRI/headers, third-party scripts, service workers, or dependencies/CI.

## REACT-CONFIG-001 — No secrets in the client bundle (Critical if secrets exposed)
- Required: no secrets in React code, `public/` assets, or build-time env vars for client consumption. Assume any runtime-available value can be extracted by an attacker. Source maps are sensitive operational artifacts: do not publish publicly, or only behind auth / to an error-reporting provider — they reveal code structure and internal URLs.
- Bad: `process.env.REACT_APP_*` or `import.meta.env.VITE_*` holding private keys/credentials; hard-coded secrets, committed `.env`, secrets in `public/config.json`.
- Detect: search `REACT_APP_`, `VITE_`, `NEXT_PUBLIC_`, `process.env.`, `import.meta.env.`, `apiKey`, `secret`, `token`, `private`, `password`, `client_secret`; inspect `public/` runtime config JSON. Report presence only, never the secret value.
- Fix: move secrets server-side (API, BFF, serverless function); backend mints short-lived scoped tokens if the browser must call third-party APIs.
- Basis: Create React App and Vite both warn client env vars are embedded in the build/bundle and visible to anyone inspecting files.

## REACT-CSP-001 — Content Security Policy (Medium to High)
- Required: deploy CSP in production (SHOULD generally; MUST for apps rendering untrusted content or integrating third-party scripts). Avoid `unsafe-inline`/`unsafe-eval` where possible; use nonces/hashes for needed inline scripts and keep the policy realistic; use CSP to require/encourage SRI where appropriate.
- Bad: no CSP on the app shell; broad `unsafe-inline`/`unsafe-eval` without justification; `script-src *` or overly broad sources.
- Detect: server/CDN config, headers on `index.html` responses, framework config; if absent in repo, mark "verify at edge".
- Fix: HTTP response headers (preferred); report-only first, then enforce.
- Basis: OWASP — CSP is defense-in-depth against XSS and can enforce SRI even on static sites, never the only defense.

## REACT-SRI-001 — Subresource Integrity for third-party assets (Low)
- Required: treat third-party JS as arbitrary code in your origin. From a CDN/third party: use SRI (`integrity=...`) and `crossorigin` where applicable, pin exact versions (no "latest"), prefer self-hosting critical code.
- Bad: `<script src="https://cdn.example.com/lib/latest.js"></script>` without integrity; tag managers dynamically loading arbitrary scripts without governance.
- Detect: `<script src=`, `<link rel="stylesheet" href=` in `public/index.html`, templates, SSR wrappers; tag-manager snippets (GTM, Segment); dynamic runtime script loading.
- Fix: SRI hashes for stable assets or self-host; governance under REACT-3P-001.
- Basis: MDN — browsers verify fetched resources against a cryptographic hash so CDN tampering is detected.

## REACT-3P-001 — Third-party JS and tag managers (High)
- Required: minimize third-party scripts and treat each as a supply-chain risk; know exactly what executes in your origin and why. Governance: review and pin versions (or mirror in-house), restrict data access (data-layer approach), SRI + CSP, consider sandboxing untrusted UI in iframes.
- Bad: unreviewed analytics/ads with full DOM/cookie/storage/user-data access; tag managers changeable by non-engineering roles with no change control.
- Detect: GTM, Segment, Hotjar, FullStory snippets; dynamic insertion via `document.createElement('script')`, `.src = ...`, `.appendChild(script)`.
- Fix: keep only necessary vendors; self-host/mirror, SRI, controlled data layer where feasible.
- Basis: OWASP — a compromised third-party server can inject malicious JS: arbitrary code execution and disclosure of sensitive info.

## REACT-SW-001 — Service workers (Medium)
- Required: HTTPS only (except `localhost` dev), secure contexts. Do not cache sensitive authenticated API responses unless explicitly designed and threat-modeled. Safe update strategy: prompt reload, versioned caches, remove old caches on activate. Service workers act as request/response proxies.
- Bad: caching "everything" in an authenticated app; long-lived caches with PII/user-specific content shared across accounts.
- Detect: `navigator.serviceWorker.register`, `workbox`, `precacheAndRoute`, custom `fetch` handlers; `caches.open`, `cache.put`, `respondWith`.
- Fix: cache static assets only (JS/CSS/images) unless a designed offline model exists; user-scoped cache keys if user data must be cached; clear update mechanism.
- Basis: MDN — service workers require HTTPS and act as a proxy for requests/responses; secure contexts keep powerful APIs from MITM attackers.

## REACT-HEADERS-001 — Security headers for the app shell (Medium)
- Required for a typical SPA origin: CSP, `X-Content-Type-Options: nosniff`, clickjacking protection (`frame-ancestors` and/or `X-Frame-Options`, unless embedding is an explicit product requirement), `Referrer-Policy`, `Permissions-Policy` as appropriate. They must be set somewhere (CDN/edge/server) even if not in the repo.
- Bad: no security headers anywhere; CSP missing on apps rendering untrusted content or using third-party scripts.
- Detect: server/CDN config in repo (nginx, Cloudflare, Vercel, etc.); if absent, flag "verify at runtime/edge".
- Fix: set centrally at the edge; CSP realistic and iterative (report-only → enforce).
- Basis: MDN clickjacking guidance (`X-Frame-Options`, CSP `frame-ancestors`); OWASP CSP guidance prefers delivery via response headers.

## REACT-SUPPLY-001 — Dependency and supply-chain hygiene (Low)
- Required: lockfile + reproducible installs in CI. Audit dependencies regularly and respond quickly to advisories for React, react-dom, routers, build tooling (Vite/Webpack), sanitizers, auth libs. Reduce install-time script and typosquatting exposure.
- Practice: CI uses `npm ci` (or Yarn frozen lockfile / pnpm equivalent); vulnerability scanning via `npm audit`, Dependabot/alerts.
- Bad: no lockfile or lockfile ignored in CI; `npm install` in CI; unpinned/unreviewed high-risk deps; sudden major updates without review; blindly running third-party install scripts.
- Detect: `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`; CI `npm install` vs `npm ci`; `postinstall` scripts and suspicious build steps.
- Fix: enforce lockfile in CI; audit regularly; pin/upgrade responsibly; restrict install scripts where feasible (OWASP notes `--ignore-scripts` reduces attack surface).
- Basis: npm — `npm ci` requires an existing lockfile and fails on mismatch; `npm audit` reports known vulnerabilities, some needing manual review.
