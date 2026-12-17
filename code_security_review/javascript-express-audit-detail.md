# Express audit detail: scanning heuristics, finding format, sources

Detail for `references-best-practices/javascript-express-web-server-security.md`. Open this when running an active audit/scan, or when you need a source URL. The main spec holds the rules themselves.

## Audit order

1. Entrypoints (server/app bootstrap), deployment manifests, Dockerfiles, process manager config, CI/CD.
2. Express settings + middleware stack order (helmet, parsers, auth, sessions, CSRF, CORS).
3. Proxy trust (`trust proxy`) and IP/protocol/host handling.
4. Auth flows, sessions, cookies, password reset links, redirect handling.
5. State-changing routes + CSRF protections (cookie-authenticated apps).
6. Template rendering and XSS defenses (HTML generation, CSP, `res.locals`).
7. File handling (uploads + downloads + static files) and path traversal.
8. Injection classes (SQL, NoSQL, command execution, unsafe deserialization).
9. Outbound requests (SSRF) and webhook/callback delivery.
10. Rate limiting / brute-force defenses / abuse controls.
11. Dependency hygiene / lockfiles / npm audit / vulnerable Express versions.

## Required finding format

For each issue: Rule ID; Severity (Critical / High / Medium / Low); Location (file path + function/route/middleware name + line(s)); Evidence (exact code/config snippet); Impact (what could go wrong, who can exploit it); Fix (safe change, prefer minimal diff); Mitigation (defense-in-depth if immediate fix is hard); False positive notes (what to verify if uncertain).

## High-signal scanning heuristics

- TLS / transport: `app.listen(80` without reverse proxy mention; missing `helmet`; cookies missing `secure`. Only applies to web-facing applications; internal apps likely won't have TLS.
- Proxy trust: `app.set('trust proxy', true)`; logic using `req.ip`/`req.protocol`/`req.hostname`.
- Security headers / fingerprinting: missing `helmet(`; missing `app.disable('x-powered-by')`.
- Cookies / sessions: `express-session` with missing `store` (MemoryStore risk), hard-coded `secret:`, missing `cookie: { secure/httpOnly/sameSite }`; `cookie-session` storing large objects or secrets.
- Body parsing limits: `express.json()` or `express.urlencoded()` without `limit`/`parameterLimit`/`depth`.
- CSRF: POST/PUT/PATCH/DELETE routes using cookie auth with no CSRF tokens/origin checks.
- Open redirects: `res.redirect(req.query.next)` or similar.
- XSS / HTML output: `res.send(` building HTML with user input; template "safe" flags; untrusted values in `res.locals`.
- File handling: `res.sendFile(` / `res.download(` where path originates from request; `express.static('uploads')`.
- Injection: SQL strings + template literals into DB calls; `child_process.exec` / `execSync` / `shell: true`.
- SSRF: outbound `fetch/axios/got` to user-provided URLs.
- Brute force / abuse: auth endpoints lacking throttling; no rate limiting middleware.
- Supply chain: outdated Express versions; no lockfiles; no `npm audit` workflow.
- Node runtime hazards: `--inspect` in production scripts; `insecureHTTPParser` usage.

Always confirm: data origin (untrusted vs trusted); sink type (HTML/template, SQL/NoSQL, subprocess, filesystem, redirect, outbound HTTP); protective controls present (validation, allowlists, middleware, proxy config, header policies); whether protections are at the edge vs in app code.

## Sources (accessed 2026-01-27)

Express documentation:

- Production Best Practices — Security: https://expressjs.com/en/advanced/best-practice-security.html
- Behind Proxies (`trust proxy`): https://expressjs.com/en/guide/behind-proxies.html
- Express 5.x API Reference (parsers, static, sendFile, redirect, cookies): https://expressjs.com/en/5x/api.html
- Error Handling: https://expressjs.com/en/guide/error-handling.html
- express-session (cookie flags, secret rotation, fixation mitigation, MemoryStore warning): https://expressjs.com/en/resources/middleware/session.html

Node.js and npm:

- Node.js Security Best Practices (DoS, proxy guidance, inspector risks, request smuggling): https://nodejs.org/en/learn/getting-started/security-best-practices
- npm audit: https://docs.npmjs.com/cli/v9/commands/npm-audit/

OWASP Cheat Sheet Series:

- Session Management: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- CSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- XSS Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Input Validation: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- Nodejs Security: https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html
- SQL Injection Prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OS Command Injection Defense: https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
- SSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- File Upload: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- Unvalidated Redirects and Forwards: https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
- HTTP Headers: https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html

Versioning / advisories:

- Express package (npm): https://www.npmjs.com/package/express
- Express open redirect advisory CVE-2024-29041: https://nvd.nist.gov/vuln/detail/CVE-2024-29041
