#!/usr/bin/env bash

if [ -z $1 ]; then
    echo "No server name sent as argument"
    exit 1
fi

declare -A db_ports=(
    ["dev"]="6001"
    ["qa"]="6002"
    ["uat"]="6003"
    ["d1"]="6004"
    ["d2"]="6005"
    ["d3"]="6006"
    ["d4"]="6007"
    ["d5"]="6008"
    ["d6"]="6009"
    ["d7"]="6010"
    ["d8"]="6011"
    ["d9"]="6012"
    ["d10"]="6013"
    ["d11"]="6014"
    ["d12"]="6015"
    ["d13"]="6016"
    ["d14"]="6017"
)

for server in "${!db_ports[@]}"; do
    if [ $server == $1 ]; then
        . ./.env
        PGPASSWORD=${DB_READ_PROXY_PASSWORD} psql -h ${DB_READ_PROXY_HOST} -p ${db_ports[$server]} -U db_read -d ${DB_NAME}
        exit 0
    fi
done

echo "Server name does not contain $1"
exit 1
