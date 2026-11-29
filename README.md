# Cuort

Cuort is an AI-assisted customer support workspace. Customers create and track support tickets; support staff manage conversations and knowledge documents; administrators provision staff and review service analytics. A five-stage workflow can classify tickets, retrieve relevant knowledge, draft a response, and flag cases that need human attention.

AI output is a draft. Support staff review and approve customer-facing replies, and the system does not directly perform refunds or account changes.

## Architecture

```mermaid
flowchart LR
    Browser[React and TypeScript] -->|HTTPS, same origin| Proxy[Caddy reverse proxy]
    Proxy --> Web[Nginx static frontend]
    Proxy --> API[FastAPI]
    API --> DB[(PostgreSQL and pgvector)]
    API --> Redis[(Redis rate limits)]
    API --> Agents[LangGraph ticket workflow]
    Agents --> Embed[Local Sentence Transformers embeddings]
    Agents --> LLM[Groq API, when configured]
    Embed --> DB
```

## Ticket Workflow

```mermaid
flowchart TD
    A[Customer creates ticket] --> B[Persist ticket and initial message]
    B --> C[Intake and summary]
    C --> D[Classification and priority]
    D --> E[Search knowledge in PostgreSQL]
    E --> F[Draft a grounded response when evidence is available]
    F --> G[Escalation and safety checks]
    G --> H{Human attention required?}
    H -->|Yes| I[Support staff review and respond]
    H -->|No| J[Support staff review and approve draft]
    I --> K[Conversation and ticket status updated]
    J --> K
```

The workflow is implemented as five LangGraph nodes: intake, classification, knowledge retrieval, response generation, and escalation. It runs after ticket creation and can also be triggered by an authorized support user. A ticket without suitable knowledge evidence does not receive an AI-generated reply. Agent activity and conversation messages are stored with the ticket.

## Technology

| Area | Implementation |
|---|---|
| Web client | React, TypeScript, Vite |
| API | Python 3.12, FastAPI, Pydantic |
| Persistence | PostgreSQL, SQLAlchemy, pgvector |
| Rate limiting | Redis in production; process memory in development |
| Workflow | LangGraph with five Python agent modules |
| Text generation | Groq API, configured on the backend |
| Embeddings | Sentence Transformers, computed locally |
| Authentication | Argon2 password hashes and signed JWTs |
| Deployment | Docker Compose, Nginx, Caddy TLS reverse proxy |

## Run With Docker Compose

Requirements: Docker Desktop with the Compose plugin, and a Groq API key if AI processing is needed.

1. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set `POSTGRES_PASSWORD` to a unique URL-safe value and `JWT_SECRET_KEY` to a random secret of at least 32 characters. Keep `.env` private and untracked. Set `GROQ_API_KEY` only when enabling model-backed processing. `GROQ_API_KEY` is a backend secret; never use a `VITE_` prefix for secrets.

3. Start the services:

   ```powershell
   docker compose up --build -d
   ```

4. Open `https://localhost`. Caddy uses its local certificate authority for the local hostname; the browser may ask you to trust that local certificate.

For a public deployment, set `DOMAIN` to a hostname whose DNS points to the server and allow inbound TCP ports 80 and 443 (plus UDP 443 for HTTP/3). Caddy provisions and renews public certificates. The API and data services are not published directly to the host by Compose.

Compose constructs the API's database URL from the PostgreSQL settings. Use a URL-safe database password so it can be embedded in that URL. When running the API outside Compose, set `DATABASE_URL` to a valid PostgreSQL connection string.

## Provision Staff

Public registration creates customer accounts only. Create the first administrator from a trusted shell after the services are healthy; the command prompts for the password without putting it in shell history:

```powershell
docker compose exec api python -m backend.app.cli provision-user --role admin --email admin@example.com --full-name "Cuort Admin"
```

Use `--role support_agent` for support staff. Privileged accounts require a password of at least 12 characters. The application does not expose a public endpoint for creating staff accounts.

## API Overview

All routes use the `/api/v1` prefix. Interactive API documentation is available at `/docs` outside production and disabled in production.

| Area | Routes |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/token`, `POST /auth/logout`, `GET /auth/me` |
| Tickets | `POST /tickets`, `GET /tickets`, `GET /tickets/{id}`, `POST /tickets/{id}/messages`, `PATCH /tickets/{id}/status` |
| Staff ticket actions | `POST /tickets/{id}/assign`, `/approve`, `/escalate`, `/analyze`; `GET /tickets/{id}/timeline` |
| Knowledge | `POST /knowledge/upload`, `GET /knowledge`, `DELETE /knowledge/{id}`, `POST /knowledge/search` |
| Administration | `GET` and `POST /admin/users`, `GET /admin/analytics` |
| Health | `GET /api/v1/health` |

Permissions are enforced by role and ticket ownership. Customers can access only their own tickets; internal notes and staff timelines are restricted to staff. Knowledge uploads are limited to PDF files up to 25 MiB.

## Development and Tests

The Compose stack provides the PostgreSQL/pgvector and Redis services required for integration tests. After starting it and setting `.env`, run backend tests in the API container:

```powershell
docker compose exec api python -m pytest backend/tests -q
```

Run frontend checks locally:

```powershell
Set-Location frontend
npm ci
npm run lint
npm run build
```

## Security Operations

- Browser sessions use an HttpOnly, SameSite=Strict cookie; cookies are Secure in production. Token responses are marked `no-store`.
- Passwords are stored with Argon2. New account passwords must be 12–128 characters.
- Production rate limits use Redis and fail closed if Redis is unavailable. Cookie-authenticated write requests require an allowed origin.
- Caddy terminates HTTPS and sets browser security headers, including a Content Security Policy. The production API is reachable through the proxy, not a published host port.
- Keep database credentials, `JWT_SECRET_KEY`, and `GROQ_API_KEY` in the server-side environment. Rotate them if exposed; do not commit `.env` or paste secrets into logs, tickets, or source control.
- When configured, ticket content needed for generation is sent to Groq. Review the provider's current data handling terms and your organization's privacy requirements before using real customer data.
- This repository does not implement automatic data-retention or deletion policies. Operators must define retention, backups, access controls, and applicable privacy obligations for their deployment.

Security controls reduce risk but do not constitute a formal security audit or guarantee that all vulnerabilities are absent. Review dependency advisories and deployment configuration regularly.