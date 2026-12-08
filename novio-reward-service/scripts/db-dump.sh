
. ./.env

dump_file="${DB_NAME}_full_$(date +"%Y_%m_%d_%H_%M_%S").dump"
PGPASSWORD=${DB_PASSWORD} pg_dump -h ${DB_HOST} -U ${DB_USER} -d ${DB_DATABASE} -p ${DB_PORT} -Fc -Z6 -s -f .data/$dump_file

echo "Created .data/$dump_file";
