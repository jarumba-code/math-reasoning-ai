# Math Reasoning AI

A web-based mathematics reasoning assistant with a chat interface, multi-step solution traces, code display, user preferences and conversation history. The project uses a TypeScript/React frontend, an Express/tRPC backend, Drizzle ORM and a MySQL database.

> **Status:** active development. The repository includes automated tests and deployment configuration. Verify the configured LLM provider, authentication/OAuth setup and production environment before presenting the service as a live public product.

## Features represented in the codebase

- Chat-oriented math problem solving through an LLM integration.
- Multi-step reasoning traces and confidence/time metadata in the interface.
- Conversation creation, history, loading and deletion.
- User preferences and profile settings.
- Code-generation display and syntax highlighting.
- Backend caching, request de-duplication and rate-limiting modules.
- Vitest coverage for reasoning, routes, database and rate-limiter behavior.

The TODO file records completed implementation milestones alongside explicitly deferred enhancements. Read it as a development log, not as proof that every feature has been independently validated in production.

## Technology

- React 19, TypeScript and Vite
- Express and tRPC
- Drizzle ORM with MySQL
- Vitest
- Docker / Docker Compose
- Manus OAuth and LLM-provider integration (environment-dependent)

## Requirements

- Node.js 22 (matches the repository Dockerfile)
- pnpm version declared by the `packageManager` field
- Docker Desktop / Docker Compose for the containerized MySQL setup

## Local development

Install dependencies:

```bash
corepack enable
pnpm install --frozen-lockfile
```

Create a local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Fill in all required values locally. Generate a unique JWT secret rather than using a sample value. Never commit `.env` or paste provider keys into issues, source files or client-side variables.

Start the database and application:

```bash
docker compose up --build
```

For development without Docker, start the MySQL database separately, configure `DATABASE_URL` and `JWT_SECRET`, then run:

```bash
pnpm dev
```

The development server defaults to port 3000 and may select the next available port if that port is occupied.

## Useful commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm check` | TypeScript type check |
| `pnpm test` | Run Vitest tests |
| `pnpm build` | Build frontend and server bundles |
| `pnpm start` | Start the production server |
| `pnpm db:push` | Generate and apply Drizzle migrations |

Run validation before proposing a release:

```bash
pnpm check
pnpm test
pnpm build
```

## Environment and security

The application requires database, authentication and LLM-provider configuration. The Docker Compose file now fails when critical database credentials or the JWT secret are absent instead of silently using predictable defaults.

- Use a unique random `JWT_SECRET` for each environment.
- Use strong MySQL passwords and restrict database network access.
- Keep server-side LLM credentials out of browser-exposed `VITE_*` variables.
- Use HTTPS, trusted origins and managed secrets in production.
- Review OAuth callback URLs and the deployed provider configuration before enabling public access.

## Deployment

See [DOCKER_DEPLOYMENT.md](DOCKER_DEPLOYMENT.md) for the container deployment guide. Validate the actual compose configuration and health checks against your deployment platform; a Dockerfile or deployment guide alone does not prove a successful production deployment.

## Project roadmap

The current TODO includes deferred message search/filtering and a theme toggle. Future work should prioritize reliable provider configuration, automated end-to-end coverage, accessibility, privacy/data-retention documentation and a public demo that does not expose user data.
