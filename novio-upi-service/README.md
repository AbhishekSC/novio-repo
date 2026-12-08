# Novio UPI Service - Project Setup and Common Commands

## 1. Prerequisites

- Node.js 24+ (recommended)
- npm 10+
- Docker and Docker Compose (for local dependencies)
- PostgreSQL client tools (optional, for DB scripts in `scripts/`)
- PM2 (required for `pm2`-based run scripts)

Install PM2 globally (if needed):

```bash
npm install -g pm2
```

## 2. Initial Setup

From the project root:

```bash
npm install
cp .env.example .env
```

Update `.env` with your local values.

## 3. Start Local Dependencies

Use Docker Compose to start required local services:

```bash
docker compose up -d
```

Stop services:

```bash
docker compose down
```

## 4. Development Run

Run the service in watch mode:

```bash
npm run start
```

Run PM2-based development mode:

```bash
npm run pm2:dev
```

Run consumer in development mode:

```bash
npm run consumer:dev
```

## 5. Build and Quality Checks

Build project:

```bash
npm run build
```

Run tests:

```bash
npm run test
```

Lint:

```bash
npm run lint
```

Auto-fix lint issues:

```bash
npm run lint:fix
```

Type check:

```bash
npm run typecheck
```

Format all files:

```bash
npm run format
```

Check formatting only:

```bash
npm run format:check
```

## 6. Database / Schema Utilities

Generate schema artifacts:

```bash
npm run schema:generate
```

Useful DB helper scripts:

```bash
./scripts/psql.sh
./scripts/psql-read.sh
./scripts/psql-proxy.sh
./scripts/db-dump.sh
./scripts/db-restore.sh
```

## 7. Common Commands Cheat Sheet

- Install dependencies: `npm install`
- Start with file watch: `npm run start`
- Build: `npm run build`
- Run API with PM2: `npm run pm2`
- Run API with PM2 (GCP profile): `npm run pm2-gcp`
- Run consumer: `npm run consumer`
- Run tests: `npm run test`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Format: `npm run format`

## 8. Troubleshooting

- If PM2 commands fail, install PM2 globally:
  - `npm install -g pm2`
- If environment variables are missing, compare `.env` against `.env.example`.
- If local services are unhealthy, restart Docker services:
  - `docker compose down && docker compose up -d`
