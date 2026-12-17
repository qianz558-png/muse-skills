# React auth, network, navigation, messaging, files — rule detail

Detail for `references-best-practices/javascript-typescript-react-web-frontend-security.md`. Open when a finding or new code touches token/session storage, cookie CSRF, frontend authorization, outbound requests, redirects, `postMessage`, or file uploads/previews.

## REACT-AUTH-001 — Token/session storage resilient to XSS (Medium)
- Required: avoid session identifiers or long-lived tokens in `localStorage`/Web Storage — XSS can exfiltrate them. If tokens must exist client-side, prefer in-memory, short-lived, with refresh; scope and rotate; no long-lived bearer tokens in persistent storage. Prefer HttpOnly cookies for session tokens where possible (needs a CSRF strategy, REACT-CSRF-001).
- Bad: `localStorage.setItem('token', ...)` / `sessionStorage` equivalents; refresh tokens in `localStorage`; treating Web Storage data as trusted.
- Detect: grep `localStorage.`, `sessionStorage.`, `setItem(`, `getItem(`, `token`, `jwt`, `refresh`; check "remember me" persistence.
- Fix: HttpOnly cookies + CSRF protections, or short-lived in-memory tokens; reduce token scope and lifetime.
- Basis: OWASP HTML5 guidance warns one XSS can steal all Web Storage data; OAuth browser-based-apps guidance notes persistent-storage tokens are reachable by malicious JS.

## REACT-CSRF-001 — Cookie-authenticated state-changing requests (High)
- Not a concern if the app does not use cookie auth (e.g. Authorization header instead).
- Required: with cookie auth, protect state-changing requests (POST/PUT/PATCH/DELETE); use a CSRF token mechanism (synchronizer token or double-submit cookie) or other robust backend-appropriate pattern; SameSite cookies are defense-in-depth, not the sole defense.
- Bad: `fetch('/api/transfer', { method: 'POST', credentials: 'include' })` with no CSRF token/header; GET for state-changing operations.
- Detect: enumerate state-changing calls; check `credentials: 'include'` / `withCredentials: true` and whether a CSRF header (e.g. `X-CSRF-Token`) is attached; absence of any "csrf" utility is suspicious.
- Fix: fetch token from a safe endpoint, attach to state-changing requests, validate server-side; keep SameSite + Origin/Referer validation as depth.
- Basis: OWASP — SameSite Lax is often the usability/security balance but not a substitute for CSRF protection.

## REACT-AUTHZ-001 — No frontend-only authorization (High only if used as primary protection)
- Required: frontend authorization checks are UX only; enforce authorization on the server for every protected resource or action. React cannot protect server resources by itself.
- Bad: actions hidden in UI but callable via API without server checks; `if (user.isAdmin) { showAdminPanel(); }` with no server enforcement.
- Detect: UI gating around sensitive actions; in a frontend-only audit report "client checks are not security; verify backend".
- Fix: add/confirm server-side checks; keep frontend gating as convenience.

## REACT-NET-001 — Data exfiltration / credential leakage via dynamic requests (Medium to High)
- Required: never make authenticated requests to attacker-controlled origins; user input should not control request destination (scheme/host/port). Centralize fetch/axios clients with fixed `baseURL` or strict allowlist, strict redirect handling, explicit `credentials` usage.
- Bad: `fetch(userProvidedUrl, { credentials: 'include' })`; `axios.create({ baseURL: userProvidedBase })`; client "URL fetch/preview" hitting arbitrary domains with sensitive headers. Browsers limit some cross-origin behavior, but leaking tokens/headers to untrusted endpoints remains a common failure.
- Detect: `fetch(`/`axios(` whose argument or `baseURL` derives from query params, localStorage, API responses, postMessage; `credentials: 'include'`, `withCredentials: true`.
- Fix: destination allowlists; disallow cross-origin unless explicitly required; strip credentials/Authorization for non-allowlisted destinations.

## REACT-REDIRECT-001 — Open redirects / untrusted navigation (Medium)
- Required: validate targets from untrusted input (`next`, `returnTo`, `redirect`); allow only same-site relative paths or a strict allowlist of trusted origins. Open redirects feed phishing and can undermine SSO/OAuth flows.
- Bad: `window.location.href = new URLSearchParams(location.search).get('next')`; `navigate(next)` from query params.
- Detect: search `next`, `returnTo`, `redirect`, `window.location`, `navigate(`; trace the target's origin.
- Fix: relative paths only (e.g. `/^\/[^\s]*$/`) or allowlisted origins; fall back to a safe default (`/`) when invalid. See also REACT-URL-001.

## REACT-POSTMSG-001 — `postMessage` origin validation (Medium to High, by what messages can do)
- Required: specify exact `targetOrigin` when sending (not `*`) unless a strict reason exists; validate `event.origin` and message shape on receipt; never evaluate message data as code or insert it as HTML.
- Bad: `window.postMessage(data, '*')` to unknown targets; `addEventListener('message', e => eval(e.data))`; `element.innerHTML = e.data`.
- Detect: search `postMessage(`, `addEventListener('message'`; check origin checks and safe handling.
- Fix: strict origin allowlists + schema validation (e.g. zod); treat payload strictly as data, render via React.
- Basis: OWASP HTML5 guidance — specify expected origin, check sender origin, validate data, avoid eval/innerHTML with message content.

## REACT-FILE-001 — File uploads and previews (Medium; High if stored-XSS possible)
- Required: treat uploaded files/previews as potentially malicious; do not render uploaded HTML/SVG/other active content inline unless sanitized and explicitly required. Validate file types client-side for UX, but rely on server-side validation for security.
- Bad: rendering user-uploaded HTML as content; inline untrusted SVG/HTML via `dangerouslySetInnerHTML` or `<iframe srcdoc=...>` unsanitized.
- Detect: `input type="file"`, `FileReader`, `URL.createObjectURL`, `<iframe>`, `<object>`, `<embed>`; trace where uploaded content is later displayed.
- Fix: restrict accepted types, sanitize where needed, prefer download/attachment for risky types; server enforces type checking, renaming, scanning, storage outside webroot.
- Basis: OWASP file-upload guidance — allowlist extensions, validate type, generate filenames, limit size, store outside webroot, consider client-side active content (XSS/CSRF) when files are publicly retrievable.
