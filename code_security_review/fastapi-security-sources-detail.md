# FastAPI security sources

Detail for `references-best-practices/python-fastapi-web-server-security.md`.
Open when a rule needs its primary source or advisory. Sources accessed
2026-01-27.

## Framework and stack documentation

- FastAPI (PyPI, versioning): https://pypi.org/project/fastapi/
- FastAPI Security "First Steps" (Authorization Bearer conventions):
  https://fastapi.tiangolo.com/tutorial/security/first-steps/
- FastAPI Dependencies reference (`Depends`, `Security`):
  https://fastapi.tiangolo.com/reference/dependencies/
- FastAPI APIRouter reference (router-level dependencies):
  https://fastapi.tiangolo.com/reference/apirouter/
- FastAPI response models: https://fastapi.tiangolo.com/tutorial/response-model/
- FastAPI extra models (separate input/output schemas):
  https://fastapi.tiangolo.com/tutorial/extra-models/
- FastAPI WebSockets: https://fastapi.tiangolo.com/advanced/websockets/
- Starlette (PyPI): https://pypi.org/project/starlette/
- Starlette WebSockets: https://starlette.dev/websockets/
- Uvicorn (PyPI): https://pypi.org/project/uvicorn/
- Pydantic docs (v2.12.x): https://docs.pydantic.dev/latest/
- Jinja Sandbox: https://jinja.palletsprojects.com/en/stable/sandbox/

## OWASP standards and cheat sheets

- Session Management:
  https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- CSRF Prevention:
  https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- XSS Prevention:
  https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Mass Assignment:
  https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
- SQL Injection Prevention:
  https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OS Command Injection Defense:
  https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
- SSRF Prevention:
  https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- File Upload:
  https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- Unvalidated Redirects and Forwards:
  https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
- HTTP Security Response Headers:
  https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html
- WebSocket Security:
  https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html
- API Security Top 10 (2023): https://owasp.org/API-Security/editions/2023/en/0x11-t10/
- WSTG Testing for Server-Side Template Injection:
  https://owasp.org/www-project-web-security-testing-guide/v41/4-Web_Application_Security_Testing/07-Input_Validation_Testing/18-Testing_for_Server_Side_Template_Injection
- WSTG Testing WebSockets:
  https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/10-Testing_WebSockets

## Starlette advisories (historical examples)

- CVE-2023-29159, StaticFiles path traversal, fixed 0.27.0:
  https://advisories.gitlab.com/pkg/pypi/starlette/CVE-2023-29159/
- CVE-2024-47874, multipart/form-data DoS, fixed 0.40.0:
  https://advisories.gitlab.com/pkg/pypi/starlette/CVE-2024-47874/
- CVE-2025-62727, FileResponse Range-header DoS, fixed 0.49.1:
  https://advisories.gitlab.com/pkg/pypi/starlette/CVE-2025-62727/
