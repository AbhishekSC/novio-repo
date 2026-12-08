#!/usr/bin/env bash

. ./.env
docker compose exec --env PGPASSWORD=${DB_PASSWORD} postgres psql -U ${DB_USER} -d ${DB_NAME}
