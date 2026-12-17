# React XSS and rendering — rule detail

Detail for `references-best-practices/javascript-typescript-react-web-frontend-security.md`. Open when a finding or new code touches raw HTML, DOM sinks, untrusted URLs, markdown/rich text, or Trusted Types. Severities and the one-line requirement for each rule are in the main document; this file holds the insecure patterns, detection hints, and fixes.

## REACT-XSS-001 — `dangerouslySetInnerHTML` (High only if attacker-controlled HTML proven)
- Required: avoid unless absolutely necessary. If used, sanitize untrusted HTML with a proven sanitizer (e.g. DOMPurify, an XSS sanitizer for HTML/SVG/MathML) in an allowlist-oriented configuration; keep sanitization centralized and heavily reviewed; add CSP, consider Trusted Types (REACT-TT-001).
- Bad: `<div dangerouslySetInnerHTML={{ __html: userHtml }} />` with `userHtml` from API/URL/storage; regex or ad-hoc stripping, incomplete allowlists.
- Detect: grep `dangerouslySetInnerHTML`, `__html:`; trace the HTML string's origin (API/CMS/URL/localStorage).
- Fix: render structured data as React elements instead of HTML strings; if rich text is required, sanitize then render; add CSP; remove dangerous sinks where possible.
- Basis: React warns this is dangerous and can introduce XSS; OWASP calls unsanitized `dangerouslySetInnerHTML` a common framework escape-hatch pitfall.

## REACT-XSS-002 — Rely on React escaping (High when bypassed)
- Required: render untrusted strings via JSX interpolation (`{value}`) and React props, escaped by default. Never build HTML strings from untrusted data and inject them. Treat any escape hatch as high risk requiring review.
- Bad: `element.innerHTML = userValue`, `document.write(userValue)`, `insertAdjacentHTML(..., userValue)`.
- Detect: grep `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser`, `createContextualFragment`.
- Fix: render text through React; if HTML is truly needed, sanitize under REACT-XSS-001 + REACT-TT-001.
- Basis: React DOM escapes values embedded in JSX before rendering to help prevent injection attacks.

## REACT-DOM-001 — DOM XSS sinks (High)
- Required: avoid direct DOM injection sinks even outside React rendering unless strongly controlled; if required, inputs must be trusted/validated/sanitized and Trusted Types should be enforced.
- Bad: `someEl.innerHTML = untrusted`; `document.write(untrusted)`; `new DOMParser().parseFromString(untrusted, 'text/html')` followed by insertion.
- Detect: grep `innerHTML`, `outerHTML`, `document.write`, `DOMParser`, `Range().createContextualFragment`, `insertAdjacentHTML`.
- Fix: `textContent` for text; React rendering over manual DOM manipulation; vetted sanitizer for required HTML parsing.
- Basis: Trusted Types defines `Element.innerHTML` and `document.write()` as injection sinks that can execute script on attacker input; OWASP HTML5 guidance recommends `textContent` over `innerHTML` for untrusted data.

## REACT-URL-001 — Untrusted URLs in `href`/`src`/navigation/redirects (High only if attacker-controlled proven)
- Required: allowlist schemes and, when applicable, hosts — typically only `https:` (maybe `http:` for localhost/dev) and relative URLs for in-app navigation. Explicitly block `javascript:` and dangerous `data:` unless specialized validation and a clear use case exist. Prefer same-site relative paths (`/settings`). Validate `returnTo`/`next`/`redirect` (REACT-REDIRECT-001).
- Bad: `<img src={userProvidedUrl}>` (tracking/data exfil; worse for scripts/iframes); `window.location = next`; `navigate(next)` from query params unvalidated.
- Detect: search `href={`, `src={`, `window.location`, `location.href`, `window.open`, `navigate(`, `redirectTo`, `returnTo`, `next=`; track whether the value derives from URL/query/storage/API.
- Fix: shared `safeUrl()` — parse with `new URL(value, base)`, enforce scheme + host allowlist or same-origin; redirects relative-only or strict origin allowlist; fall back to a safe default on failure.
- Basis: OWASP notes React cannot safely handle `javascript:` or `data:` URLs without specialized validation.

## REACT-MARKUP-001 — Markdown / rich text (Medium)
- Required: assume markdown/rich text is attacker-controlled if from users or CMS; raw HTML must not render unless sanitized. Prefer renderers that disallow raw HTML by default, can be configured to, or sanitize output.
- Bad: raw-HTML passthrough enabled; inline untrusted SVG/MathML/HTML without sanitization.
- Detect: `marked`, `markdown-it`, `react-markdown`, `rehype-raw`, `sanitize: false`, `allowDangerousHtml`; `dangerouslySetInnerHTML` fed markdown output.
- Fix: disable raw HTML passthrough; sanitize output with DOMPurify or equivalent before rendering.
- Basis: OWASP XSS guidance — framework escape hatches require output encoding and/or HTML sanitization.

## REACT-TT-001 — Trusted Types (Low)
- Required: consider enabling in report-only mode first, enforce once violations are fixed. Centralize policies; treat them as high-risk code. Never create permissive pass-through policies for untrusted strings.
- Bad: policy returning the raw string unsanitized for HTML sinks; many scattered policies.
- Detect: `trustedTypes.createPolicy`; CSP `require-trusted-types-for`, `trusted-types`; remaining DOM sinks (REACT-DOM-001).
- Fix: few tightly scoped policies — HTML policy uses a sanitizer, script-URL policy uses strict allowlists; report-only, fix, then enforce.
- Basis: MDN/W3C — input is transformed (commonly sanitized) before reaching HTML sinks (`innerHTML`, `document.write`) and JS URL sinks (`script.src`), locking sinks to typed values from reviewed policies.
