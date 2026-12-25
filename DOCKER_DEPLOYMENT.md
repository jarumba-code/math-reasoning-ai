# Docker Deployment

This guide describes the Docker configuration currently checked into this repository. Review the Dockerfile and `docker-compose.yml` before using it in a new environment; do not rely on old sample passwords or copy secrets from previous deployments.

## Prerequisites

- Docker Engine or Docker Desktop with Compose v2
- A configured environment file
- Credentials for the OAuth and LLM services used by the application

## Configure secrets

Create a local `.env` from the example:

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Set all required values before starting Compose:

- `DATABASE_URL` — MySQL URL using the Compose service hostname `db`, for example `mysql://app:<MYSQL_PASSWORD>@db:3306/math_reasoning`.
- `MYSQL_ROOT_PASSWORD` — unique database root password.
- `MYSQL_PASSWORD` — unique application database password.
- `JWT_SECRET` — unique random session-signing secret.
- OAuth and server-side LLM values required by the application.

The Compose file intentionally fails when the database URL or required passwords/secrets are missing. Do not replace this behavior with weak defaults.

Never commit `.env`, database passwords, OAuth secrets, or server-side LLM credentials. Values prefixed with `VITE_` may be exposed to the browser bundle; only put public values there.

## Validate and start

```bash
docker compose config
docker compose up --build -d
docker compose ps
docker compose logs -f app
```

The application container exposes port 3000. The MySQL container exposes port 3306 for local development. Avoid publishing the database port to the public internet in a deployed environment.

## Stop services

```bash
docker compose down
```

To remove the database volume, use `docker compose down -v` only after taking a backup and confirming that all persistent data can be discarded.

## Before production

This repository's Docker configuration is a starting point, not proof of production readiness. Before deployment:

- Verify OAuth callback URLs and allowed origins.
- Verify database migrations, backup and restore procedures.
- Store secrets in the platform's secret manager.
- Restrict database network access.
- Confirm upload authorization, file-size limits and storage retention.
- Review generated-code execution and any tool execution boundary.
- Add health, error, latency and cost monitoring.
- Run `pnpm test`, `pnpm check` and `pnpm build` against the release commit.
- Test the built image and rollback procedure in a staging environment.

Do not run `docker compose down -v` against an environment containing data you need.
