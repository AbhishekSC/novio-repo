#!/usr/bin/env bash

. ./.env

dump_file="${DB_NAME}_full_$(date +"%Y_%m_%d_%H_%M_%S").dump"

echo "Creating backup $dump_file";

aws configure set default.s3.multipart_chunksize 200MB
PGPASSWORD=${DB_PASSWORD} pg_dump -h ${DB_HOST} -U ${DB_USER} -d ${DB_NAME} -Fc -Z6 |
AWS_ACCESS_KEY_ID=${AWS_S3_KEY} AWS_SECRET_ACCESS_KEY=${AWS_S3_SECRET} aws s3 cp - s3://${AWS_S3_DB_BACKUP_BUCKET}/${dump_file}

echo "Completed backup $dump_file";
