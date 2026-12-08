#!/bin/bash

mkdir -p /opt/cron-logs
cp crons /etc/cron.d/
echo "" >> /etc/cron.d/crons
chmod 0644 /etc/cron.d/crons
crontab /etc/cron.d/crons
service cron restart
