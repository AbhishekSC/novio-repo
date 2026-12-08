#!/usr/bin/env bash

. ./.env
PGPASSWORD=${READ_DB_PASSWORD} psql -U ${READ_DB_USER} -d ${READ_DB_DATABASE} -p ${READ_DB_PORT} -h ${READ_DB_HOST}
