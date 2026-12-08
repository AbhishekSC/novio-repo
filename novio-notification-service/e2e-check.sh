#!/usr/bin/env bash
PSQL="docker exec novio-notification-service-postgres-development psql -U postgres -d db_notification"

echo "=== Mailpit (email delivery) ==="
curl -s http://localhost:8025/api/v1/messages | python3 -c "import sys,json;m=json.load(sys.stdin);print('messages:',m['total']);[print(' -',x['From']['Address'],'->',','.join(t['Address'] for t in x['To']),'|',x['Subject']) for x in m['messages']]"
echo
echo "=== tbl_whatsapp_optin_logs ==="
$PSQL -c "SELECT mobile, opted_in, error, left(error_details,40) AS err FROM tbl_whatsapp_optin_logs ORDER BY updated_at DESC LIMIT 5;"
echo "=== tbl_notification_logs (failures) ==="
$PSQL -c "SELECT channel, status, novio_code, left(error_details,50) AS err FROM tbl_notification_logs ORDER BY created_at DESC LIMIT 8;"
echo "=== consumer group lag (0 = all consumed) ==="
docker exec local-redpanda rpk group describe novio-notification-group | grep -E "novio-all-notification-topic|novio-whatsapp-optin-topic"
