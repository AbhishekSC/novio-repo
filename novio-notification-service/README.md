# novio-notification-service

Notification microservice built with AdonisJS for handling notification events and integrations.

## Prerequisites

- Node.js 24+
- npm 10+
- PostgreSQL 16+ (or Docker)
- Kafka (or Docker)

## Clone and setup

1. Clone the repository and move into the project directory.

```bash
git clone <repository-url>
cd novio-notification-service
```

2. Install dependencies.

```bash
npm install
```

3. Create your local env file.

```bash
cp .env.example .env
```

4. Fill all required environment variables in `.env`.

Required keys (validated by `start/env.ts`):

- `NODE_ENV`
- `PORT`
- `HOST`
- `LOG_LEVEL`
- `APP_KEY`
- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `KAFKA_CLIENT_ID`
- `KAFKA_BROKER_LIST`
- `NEW_RELIC_LICENSE_KEY`
- `NEW_RELIC_APP_NAME`
- `NEW_RELIC_APM_LICENSE_KEY`
- `CLEVERTAP_ACCOUNT_ID`
- `CLEVERTAP_PASSCODE`
- `MIXPANEL_PROJECT_ID`
- `MIXPANEL_USERNAME`

5. Generate an app key and set it as `APP_KEY` in `.env`.

```bash
node ace generate:key
```

6. Start local infra dependencies.

```bash
docker compose up -d
```

This starts PostgreSQL, Zookeeper, and Kafka from `docker-compose.yml`.

7. Run database migrations.

```bash
node ace migration:run
```

8. Start the API in watch mode.

```bash
npm run start
```

## Migration commands

Run pending migrations:

```bash
node ace migration:run
```

Rollback last batch:

```bash
node ace migration:rollback
```

Drop all tables and rerun all migrations:

```bash
node ace migration:fresh
```

## Useful scripts

- Start API with watch: `npm run start`
- Start API with pm2: `npm run pm2`
- Start consumer with pm2: `npm run consumer`
- Run tests: `npm run test`
- Lint: `npm run lint`
- Format: `npm run format`

## Notes

- `docker compose` does not start Redis. Run Redis separately for local development.
- The service validates env values at startup. Missing required keys will fail fast.
