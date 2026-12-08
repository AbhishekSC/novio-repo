# UPI Service

Backend service built with AdonisJS and TypeScript.

## Tech Stack

- AdonisJS 7
- TypeScript
- Lucid ORM
- PostgreSQL
- Kafka (KafkaJS)
- PM2
- ESLint + Prettier + Husky

## Prerequisites

- Node.js (LTS recommended)
- npm
- Docker and Docker Compose (for local infra)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create environment file:

```bash
cp .env.example .env
```

3. Update environment values in `.env` (database, kafka, app keys).

## Local Infrastructure

This project includes a Docker Compose file for local services.

Start services:

```bash
docker compose up -d
```

Check status:

```bash
docker compose ps
```

## Run the App

Run API in watch mode:

```bash
npm start
```

## Database

Run migrations:

```bash
node ace migration:run
```

Run migrations for a specific connection profile if needed:

```bash
node ace migration:run user
```

## Kafka Consumer

Start consumer process:

```bash
npm run consumer
```

Development consumer flow:

```bash
npm run consumer:dev
```

## Scripts

- `npm run build` - Build project
- `npm run start` - Start dev server with watch mode
- `npm run dev` - Build and run PM2 dev profile
- `npm run test` - Run test suite
- `npm run typecheck` - TypeScript checks
- `npm run lint` - Lint code
- `npm run lint:fix` - Lint and auto-fix
- `npm run format` - Format with Prettier
- `npm run format:check` - Verify formatting
- `npm run commit` - Open commitizen prompt

## Code Quality and Git Hooks

- Husky is enabled via `prepare` script.
- `pre-commit` runs `lint-staged`.
- Staged files are auto-formatted and linted before commit.

## Commit Convention

Commit types configured through commitizen:

- feat
- fix
- docs
- style
- refactor
- perf
- test
- build
- ci
- chore
- revert

Use:

```bash
npm run commit
```

## Project Structure

- `app/` - Application code
- `app/kafka/` - Kafka producers, consumers, queues
- `config/` - Framework and service configuration
- `database/` - Migrations and schema rules
- `start/` - Bootstrapping files (routes, kernel, env)
- `tests/` - Test files

## Troubleshooting

- If schema generation fails with import errors, ensure `config/database.ts` uses `./database/schema_rules.ts` in `schemaGeneration.rulesPaths`.
- If Kafka warnings appear on Node 24, scripts already set `NODE_OPTIONS=--disable-warning=TimeoutNegativeWarning` where needed.
