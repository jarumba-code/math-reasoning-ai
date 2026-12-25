# Math Reasoning AI

A web application for mathematical problem solving, step-by-step explanations, confidence estimates and code-generation workflows. The UI is built with React, TypeScript and Vite; the server uses Express and tRPC, Drizzle ORM and a configurable LLM integration.

## Current capabilities

- Chat interface with conversation history and saved messages
- User profile and preference management
- Mathematical problem-solving endpoint with structured steps and a confidence estimate
- Optional reasoning modes such as self-reflection and self-consistency
- Code-generation workflow
- File upload and storage integration
- Response caching and request deduplication
- Rate-limiting middleware
- OAuth callback and session-cookie handling
- Vitest coverage for reasoning, database helpers, cache, authentication and route behavior

The model's confidence value is an application-generated estimate, not a calibrated probability or guarantee of correctness. Always independently verify important mathematical results and generated code.

## Architecture

```text
client/                 React + TypeScript + Vite UI
server/
  _core/                Express server, auth, OAuth, LLM adapter and runtime
  middleware/           Server middleware
  reasoning.ts          Problem-solving and code-generation orchestration
  routers.ts            tRPC API routes
  cache.ts              LLM response cache and request deduplication
  db.ts                 Drizzle database operations
  *.test.ts             Vitest suites
drizzle/                MySQL schema and migrations
shared/                 Shared types and constants
Dockerfile              Multi-stage Node container build
docker-compose.yml      App + MySQL local deployment
k8s-deployment.yaml     Kubernetes deployment manifest
```

## Requirements

- Node.js 22 (matches the Dockerfile)
- pnpm 10.4.1 (declared in `package.json`)
- MySQL 8 for persistent application data
- Credentials for the configured OAuth and LLM services

## Local development

1. Install pnpm if it is not already available.
2. Install dependencies:

```bash
pnpm install --frozen-lockfile
```

3. Create a local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

4. Fill in the required environment values. At minimum, configure the database URL, a unique random `JWT_SECRET`, the OAuth application values and the server-side LLM credential. Never commit `.env` or paste secrets into issues.
5. Apply the Drizzle schema/migrations:

```bash
pnpm db:push
```

6. Start the development server:

```bash
pnpm dev
```

The server starts on port 3000 by default and searches for a nearby available port if that port is occupied.

## Environment configuration

The server reads these core values:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection URL |
| `JWT_SECRET` | Session-cookie signing secret; use a unique random value |
| `OAUTH_SERVER_URL` | OAuth service base URL |
| `VITE_APP_ID` | OAuth application identifier |
| `OWNER_OPEN_ID` | Owner account identifier used by the role assignment logic |
| `BUILT_IN_FORGE_API_URL` | LLM provider endpoint |
| `BUILT_IN_FORGE_API_KEY` | Server-side LLM credential |

Other variables are consumed by the Docker and deployment configuration. Keep private keys server-side. Only use `VITE_` variables for values that are safe to expose to browser clients.

## Tests and quality checks

```bash
pnpm test
pnpm check
pnpm build
```

- `pnpm test` runs Vitest.
- `pnpm check` runs TypeScript type checking.
- `pnpm build` builds the web client and bundles the server.

Report test results only after running these commands against the commit being reviewed.

## Docker

The Docker setup uses MySQL 8 and a multi-stage Node 22 build. Configure all required secrets in a local `.env` before running Compose. The Compose configuration is being hardened to fail rather than start with example passwords or a placeholder JWT secret.

```bash
docker compose config
docker compose up --build
```

Do not deploy with development credentials or the sample environment values.

## Project status and limitations

This is an actively developed application, not a verified production service. Before public launch, validate the OAuth provider setup, database migrations and backups, file-upload limits and access controls, generated-code execution boundaries, rate limiting, observability and production secret management.
