#!/usr/bin/env bash

. ./.env
PGPASSWORD=${DB_PASSWORD} psql -h ${DB_HOST} -U ${DB_USER} -d ${DB_DATABASE}
