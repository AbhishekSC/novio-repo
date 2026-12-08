#!/usr/bin/env bash
# Usage: ./e2e-send.sh email | sms | whatsapp | optin | all
set -e
T=novio-all-notification-topic
prod(){ docker exec -i local-redpanda rpk topic produce "$1" --compression none; }

# email(){ prod "$T" <<'MSG'
# {"eventId":"e-email","idempotencyKey":"k-email","novioCode":"TEST_EMAIL","notificationCode":"E2E","channel":"EMAIL","timestamp":1789000000000,"version":1,"payload":{"template":"DUMMY","email":"qa@novio.in","params":{"name":"Abhishek"}}}
# MSG
# echo "-> EMAIL sent"; }
email(){ prod "$T" <<'MSG'
{"eventId":"e-email","idempotencyKey":"k-email","novioCode":"TEST_EMAIL","notificationCode":"E2E","channel":"EMAIL","timestamp":1789000000000,"version":1,"payload":{"template":"SBM_MPIN_CHANGE_ATTEMPT","email":"qa@novio.in","params":{"loginTime":"2026-09-11 10:30 IST","deviceInfo":"iPhone 15 Pro"}}}
MSG
echo "-> EMAIL sent (SBM_MPIN_CHANGE_ATTEMPT)"; }

sms(){ prod "$T" <<'MSG'
{"eventId":"e-sms","idempotencyKey":"k-sms","novioCode":"TEST_SMS","notificationCode":"E2E","channel":"SMS","timestamp":1789000000000,"version":1,"payload":{"to":"9876543210","template":"CUSTOMER_APP_CC_AUTO_LOGIN","type":"OTP","params":{"otp":"123456","hashCode":"AbCдE"}}}
MSG
echo "-> SMS sent"; }

whatsapp(){ prod "$T" <<'MSG'
{"eventId":"e-wa","idempotencyKey":"k-wa","novioCode":"TEST_WA","notificationCode":"E2E","channel":"WHATSAPP","timestamp":1789000000000,"version":1,"payload":{"to":"9876543210","template":"DUMMY","params":{"parameterValues":["Ravi","NX-99"],"name":"Ravi"}}}
MSG
echo "-> WHATSAPP sent"; }

optin(){ prod "$T" <<'MSG'
{"eventId":"e-optin","idempotencyKey":"k-optin","novioCode":"TEST_WA","notificationCode":"E2E","channel":"WHATSAPP_OPTIN","timestamp":1789000000000,"version":1,"payload":{"mobile":"9876543210","action":"optin"}}
MSG
echo "-> WHATSAPP OPTIN sent"; }

case "${1:-all}" in
  email) email;; sms) sms;; whatsapp) whatsapp;; optin) optin;;
  all) email; sms; whatsapp;;
  *) echo "usage: $0 email|sms|whatsapp|optin|all"; exit 1;;
esac
