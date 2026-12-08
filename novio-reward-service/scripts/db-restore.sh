
. ./.env

if [[ ${NODE_ENV} == 'production' ]]; then
  echo "Can not run restore on production"
  exit
fi

PGPASSWORD=${DB_PASSWORD} pg_restore -h ${DB_HOST} -U ${DB_USER} -d ${DB_DATABASE} -p ${DB_PORT} < $1
