# React frontend security — sources

Detail for `references-best-practices/javascript-typescript-react-web-frontend-security.md`. Open when a finding needs its primary source checked or cited. Accessed 2026-01-26.

## React documentation
- React 19 stable announcement — https://react.dev/blog/2024/12/05/react-19
- React DOM `dangerouslySetInnerHTML` warning — https://react.dev/reference/react-dom/components/common#dangerouslysetting-the-inner-html
- React (legacy) JSX escaping statement — https://legacy.reactjs.org/docs/introducing-jsx.html

## OWASP Cheat Sheet Series
- Cross Site Scripting Prevention (framework escape hatches, `dangerouslySetInnerHTML`, URL validation) — https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Content Security Policy — https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- Cross-Site Request Forgery Prevention — https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- HTML5 Security (Web Storage, postMessage, tabnabbing, sandboxed frames) — https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- Third Party JavaScript Management — https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Javascript_Management_Cheat_Sheet.html
- File Upload — https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- NPM Security — https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html

## Browser / platform (MDN, W3C)
- Trusted Types API — https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API
- W3C Trusted Types spec — https://www.w3.org/TR/trusted-types/
- Subresource Integrity — https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity
- Clickjacking defenses — https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/Clickjacking
- Using Service Workers (HTTPS, proxy behavior) — https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- Secure contexts — https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
- Link `rel` values (noopener/noreferrer) — https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/rel

## Build tooling / env exposure
- Create React App env variables warning — https://create-react-app.dev/docs/adding-custom-environment-variables/
- Vite env variables security notes — https://vite.dev/guide/env-and-mode

## Auth, dependencies, sanitizer
- OAuth 2.0 for Browser-Based Apps (token storage) — https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps
- npm audit — https://docs.npmjs.com/cli/v10/commands/npm-audit/
- npm ci — https://docs.npmjs.com/cli/v10/commands/npm-ci/
- DOMPurify — https://github.com/cure53/DOMPurify
