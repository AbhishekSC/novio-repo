#!/usr/bin/env bash

. ./.env

dump_file="${DB_NAME}_full_$(date +"%Y_%m_%d_%H_%M_%S").dump"
PGPASSWORD=${DB_PASSWORD} pg_dump -h ${DB_HOST} -U ${DB_USER} -d ${DB_NAME} -Fc -Z6 -f ../$dump_file

echo "Created ../$dump_file";
