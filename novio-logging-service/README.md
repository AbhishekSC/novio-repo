# novio-logging-service

A centralised log ingestion service for the Novio platform. It consumes structured log events from other microservices via Kafka and persists them into ClickHouse for observability and analytics.

## How It Works

```
Other services (upi-service, notification-service, ...)
        ↓  produce to
  Kafka: novio-logging-topic
        ↓  consumed by
  CoreGroupConsumer → LoggingConsumerHandler
        ↓  routes by payload.service
  ┌─────────────────────┬──────────────────────────┐
  │ upi-service         │ notification-service     │
  │ UpiService          │ NotificationService      │
  │ validate → insert   │ validate → insert        │
  └──────────┬──────────┴────────────┬─────────────┘
             ↓                       ↓
       tbl_upi_service_logs    tbl_notification_service_logs
             ↓  (on failure)
       novio-logging-dlq-topic
```

**DLQ triggers:**

- `VALIDATION_FAILED` — payload missing required fields
- `UNKNOWN_SERVICE` — `payload.service` not registered
- `CLICKHOUSE_INSERT_FAILED` — ClickHouse insert failed after all retries

## Tech Stack

- AdonisJS 7
- TypeScript
- ClickHouse (`adonisjs-clickhouse`)
- Kafka (KafkaJS)
- New Relic (APM)
- PM2
- ESLint + Prettier + Husky

## Prerequisites

- Node.js LTS
- npm
- Docker + Docker Compose

## Quick Start

1. Install dependencies.

```bash
npm install
```

2. Create local env file.

```bash
cp .env.example .env
```

3. Fill in required variables in `.env` (see Configuration below).

4. Start local infrastructure (Kafka + ClickHouse).

```bash
docker compose up -d
```

5. Run ClickHouse migrations.

```bash
node ace clickhouse:migration:run
```

6. Start the service.

```bash
npm start
```

## Configuration

Environment variables are validated at boot from `start/env.ts`. Missing or invalid keys will fail fast.

### Required `.env` Keys

| Key                         | Example                 | Notes                                   |
| --------------------------- | ----------------------- | --------------------------------------- |
| `NODE_ENV`                  | `development`           | `development` \| `production` \| `test` |
| `PORT`                      | `3333`                  | HTTP port                               |
| `HOST`                      | `localhost`             | Hostname for app binding                |
| `LOG_LEVEL`                 | `info`                  | Logger verbosity                        |
| `APP_KEY`                   | `<generated-secret>`    | Must be non-empty                       |
| `APP_URL`                   | `http://localhost:3333` | Full app URL                            |
| `KAFKA_CLIENT_ID`           | `novio-logging-service` | Kafka client identifier                 |
| `KAFKA_BROKER_LIST`         | `localhost:9092`        | Comma-separated broker addresses        |
| `NEW_RELIC_LICENSE_KEY`     | `<key>`                 | New Relic ingest key                    |
| `NEW_RELIC_APM_APP_NAME`    | `novio-logging-service` | App name shown in New Relic             |
| `NEW_RELIC_APM_LICENSE_KEY` | `<key>`                 | New Relic APM key                       |
| `CLICKHOUSE_URL`            | `http://localhost:8123` | ClickHouse HTTP endpoint                |
| `CLICKHOUSE_USER`           | `default`               | ClickHouse username                     |
| `CLICKHOUSE_DB`             | `novio_logs`            | ClickHouse database name                |

### Optional `.env` Keys

| Key                              | Default | Notes                                          |
| -------------------------------- | ------- | ---------------------------------------------- |
| `CLICKHOUSE_PASSWORD`            | —       | ClickHouse password (if auth is enabled)       |
| `LOG_MAX_RETRIES`                | `3`     | Max ClickHouse insert retry attempts           |
| `LOG_RETRY_DELAY_MS`             | `1000`  | Base delay (ms) for exponential backoff        |
| `KAFKAJS_NO_PARTITIONER_WARNING` | —       | Set to `1` to suppress KafkaJS partitioner log |
| `PROJECT_NAME`                   | —       | Used as Docker container name prefix           |

## Kafka Payload Schema

All services must publish to `novio-logging-topic` with this shape:

```jsonc
{
  "eventId": "uuid-v4", // required — unique event identifier
  "producedAt": "ISO-8601", // required — timestamp when event was produced
  "service": "upi-service", // required — registered service name (see ServiceName enum)
  "logType": "UPI_PAYMENT", // required — event type label
  "identifier": "vpa@okaxis", // required — entity being acted on
  "status": "SUCCESS", // required — outcome status
  "novioId": 12345, // optional — Novio user ID
  "errorMessage": "...", // optional — error detail on failure
  "responseTime": 130, // optional — duration in ms
  "request": {}, // optional — request body
  "response": {}, // optional — response body
  "metadata": { "key": "value" }, // optional — arbitrary string map
}
```

### Registered Services

| `service` value        | ClickHouse table                |
| ---------------------- | ------------------------------- |
| `upi-service`          | `tbl_upi_service_logs`          |
| `notification-service` | `tbl_notification_service_logs` |

## Useful Scripts

| Command                | Description                         |
| ---------------------- | ----------------------------------- |
| `npm start`            | Start with file-watch (development) |
| `npm run build`        | Build project                       |
| `npm run dev`          | Build and run via PM2 (dev profile) |
| `npm run consumer`     | Run consumer profile via PM2        |
| `npm run consumer:dev` | Build then run consumer profile     |
| `npm test`             | Run test suite                      |
| `npm run typecheck`    | TypeScript type check               |
| `npm run lint`         | Lint code                           |
| `npm run lint:fix`     | Lint and auto-fix                   |
| `npm run format`       | Format with Prettier                |
| `npm run format:check` | Verify formatting                   |

## Seed Script

`scripts/produce_test_messages.ts` publishes **100 test messages** to `novio-logging-topic` covering all four scenarios:

| Scenario            | Count | Expected outcome                                      |
| ------------------- | ----- | ----------------------------------------------------- |
| UPI valid payload   | 25    | Inserted into `tbl_upi_service_logs`                  |
| Notification valid  | 25    | Inserted into `tbl_notification_service_logs`         |
| Unknown service     | 25    | DLQ → `novio-logging-dlq-topic` (`UNKNOWN_SERVICE`)   |
| Malformed / invalid | 25    | DLQ → `novio-logging-dlq-topic` (`VALIDATION_FAILED`) |

```bash
node scripts/produce_test_messages.ts
```

> Requires the service to be running and consuming from `novio-logging-topic`.

## Project Structure

```
app/
  kafka/
    consumers/        # BaseKafkaConsumer, CoreGroupConsumer
    handlers/         # LoggingConsumerHandler (topic → service routing)
    producers/        # DlqProducer
  models/clickhouse/  # UpiServiceLog, NotificationServiceLog
  services/           # UpiService, NotificationService, ClickhouseService, MonitoringService
  validators/         # Per-service VineJS schemas
  helpers/            # LogTransformer, CommonHelper
config/               # Kafka, ClickHouse app config
contracts/            # Enums (KafkaTopic, ServiceName, MonitoringCode, ...)
database/migrations/  # ClickHouse DDL migrations
start/                # env validation, routes, events bootstrap
scripts/              # produce_test_messages.ts
```

## Troubleshooting

- **App fails at startup with env error** — check all required keys in `.env` are set.
- **Messages not being consumed** — verify the consumer is running and `KAFKA_BROKER_LIST` matches the broker.
- **ClickHouse insert errors** — confirm `CLICKHOUSE_URL`, `CLICKHOUSE_USER`, `CLICKHOUSE_DB` are correct and migrations have been run.
- **All messages going to DLQ** — check `payload.service` matches a registered `ServiceName` value exactly.
