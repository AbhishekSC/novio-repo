# OnArrival Module — Knowledge Transfer Document

---

## 1. Module Overview

### What is it?

OnArrival is an external **flight booking platform**. This module integrates Credilio's customer-facing app with OnArrival so customers can book flights using a mix of **cash + reward coins**.

### Why does it exist?

It bridges our internal systems (rewards wallet, payment gateways, customer profiles) with OnArrival's external APIs — providing SSO login, payment orchestration, coin management, and booking lifecycle tracking.

### Key Business Objectives

- Let customers pay for flights using coins + cash (Airpay / PayU)
- Handle full/partial refunds with automatic coin reversal
- Track every booking status change end-to-end
- Send real-time payment/refund webhooks back to OnArrival
- Credit earned coins after the trip is completed

---

## 2. High-Level Architecture

```mermaid
graph TD
    A[Customer App / OnArrival WebView] --> B[Routes: start/routes/on-arrival/v1.ts]
    B --> C[OnArrivalController]
    C --> D[OnArrivalService]
    D --> E[BookingsPaymentService]
    D --> F[BookingRefundService]
    D --> G[PaymentCallbackService]
    D --> H[CoinsManagementService]
    E --> I[(BookingTransaction DB)]
    E --> J[PaymentGatewayService]
    J --> K[Airpay / PayU]
    K -->|Callback| G
    L[OnArrival Platform] -->|Webhook| D
    D --> M[OnArrivalWebhookQueue]
    D --> N[OnArrivalOutboundWebhookQueue]
    N --> L
    D --> O[OnArrivalNotificationQueue]
    H --> P[(RewardsSummary / RewardsTransaction DB)]
```

---

## 3. Request Flow

### Authentication Middleware

| Route Group                                     | Middleware                  | Who calls it        |
| ----------------------------------------------- | --------------------------- | ------------------- |
| `/onarrival/v1/user/*`, `/payment/init`     | `onArrivalJwtAuth`        | OnArrival WebView   |
| `/onarrival/v1/payment/status`, `/refund/*` | `onArrivalApiKeyAuth`     | OnArrival Platform  |
| `/onarrival/v1/webhooks`, `/notifications`  | `onArrivalWebhookAuth`    | OnArrival Platform  |
| `/customer/v1/onarrival/*`                    | `auth`, `caseConverter` | Customer Mobile App |

---

### API Summary

| Route                                                      | Method | Purpose                                     | Controller Method               | Service                                          |
| ---------------------------------------------------------- | ------ | ------------------------------------------- | ------------------------------- | ------------------------------------------------ |
| `GET /customer/v1/onarrival/token`                       | GET    | Generate JWT for SSO into OnArrival WebView | `getToken`                    | `OnArrivalService.generateToken`               |
| `GET /onarrival/v1/user/profile`                         | GET    | Return customer profile + campaign offers   | `fetchProfile`                | `OnArrivalService.getProfile`                  |
| `POST /onarrival/v1/payment/init`                        | POST   | Create booking + initiate payment           | `initiatePayment`             | `BookingsPaymentService.initiatePayment`       |
| `GET /onarrival/v1/payment/status`                       | GET    | Get current payment + booking status        | `getPaymentStatus`            | `OnArrivalService.getPaymentStatus`            |
| `POST /onarrival/v1/refund/initiate`                     | POST   | Initiate cash + coin refund                 | `initiateRefund`              | `BookingRefundService.initiateRefund`          |
| `GET /onarrival/v1/refund`                               | GET    | Get refund details by refundId/paymentId    | `getRefundDetails`            | `BookingRefundService.getRefundByRefundId`     |
| `POST /customer/v1/onarrival/airpay-transaction-details` | POST   | Debug: raw Airpay transaction details       | `getAirpayTransactionDetails` | `OnArrivalService.getAirpayTransactionDetails` |
| `POST /customer/v1/onarrival/transaction-status`         | POST   | Get payment gateway transaction status      | `getTransactionStatus`        | `OnArrivalService.getTransactionStatus`        |
| `POST /onarrival/v1/webhooks`                            | POST   | Receive booking events from OnArrival       | `handleWebhook`               | `OnArrivalWebhookQueue`                        |
| `POST /onarrival/v1/notifications`                       | POST   | Receive e-ticket / invoice events           | `handleNotification`          | `OnArrivalNotificationQueue`                   |

---

## 4. End-to-End Flow

### Payment Initiation → Booking Confirmation

```mermaid
flowchart TD
    A[POST /payment/init] --> B[InitiatePaymentRequestValidator]
    B --> C[BookingsPaymentService.initiatePayment]
    C --> D{Validate amounts\n& coins balance}
    D -->|Invalid| E[Throw ValidationException]
    D -->|Valid| F[Validate selectedCampaigns]
    F --> G[Create BookingTransaction - INITIATED]
    G --> H[Record TRANSACTION_INITIATED timeline]
    H --> I[HOLD coins in RewardsSummary]
    I --> J[PaymentGatewayService.initiateTransaction]
    J --> K{Gateway chosen}
    K -->|Airpay| L[AirpayService.initiateTransaction]
    K -->|PayU| M[PayuService.initiateTransaction]
    L & M --> N[Create PaymentTransaction record]
    N --> O[Return paymentId + orderId + paymentGatewayMetaInfo]
    O --> P[Customer completes payment in WebView]
    P --> Q[Airpay / PayU callback hits our server]
    Q --> R[PaymentCallbackService.handlePaymentSuccess]
    R --> S[HOLD → SPENT coins]
    R --> T[Status: PAYMENT_SUCCESS]
    R --> U[Send outbound webhook to OnArrival]
    U --> V[OnArrival sends FLIGHT_BOOKING_SUCCESS webhook]
    V --> W[OnArrivalWebhookQueue processes event]
    W --> X[PaymentCallbackService.handleBookingConfirmation]
    X --> Y[Status: SUCCESS / CONFIRMED]
    X --> Z[Credit earned coins on fulfillment date]
```

---

### Refund Flow

```mermaid
flowchart TD
    A[POST /refund/initiate] --> B[Check Idempotency Key]
    B -->|Duplicate| C[Return cached response]
    B -->|New| D[Validate BookingTransaction status]
    D --> E[Validate fulfillment date - trip must be over]
    E --> F[Validate refund amounts ≤ originals]
    F --> G[Create RewardsSubTransaction - REFUND type]
    G --> H[Call PaymentGateway.initiateTransactionRefund]
    H --> I[Create PaymentRefundRequestLog]
    I --> J[Update BookingTransaction.meta.refundDetails]
    J --> K[Record REFUND_INITIATED timeline event]
    K --> L[Save Idempotency result]
    L --> M[Async: Send refund webhook to OnArrival]
    M --> N[OnArrival sends FLIGHT_REFUND_SUCCESS webhook]
    N --> O[BookingRefundService.handleFlightBookingRefundWebhook]
    O --> P[FIFO match oldest pending PaymentRefundRequestLog]
    P --> Q[Release coins SPENT → BALANCE]
    P --> R[Update BookingTransaction - REFUNDED]
    P --> S[Send outbound refund webhook to OnArrival]
```

---

## 5. Data Flow

```mermaid
graph LR
    App[Customer App] -->|JWT auth| API
    OnArrivalPlatform[OnArrival Platform] -->|API Key / Webhook auth| API

    subgraph API [Customer API]
        Controller --> OnArrivalService
        OnArrivalService --> BookingsPaymentService
        OnArrivalService --> BookingRefundService
        OnArrivalService --> CoinsManagementService
        OnArrivalService --> JwtTokenService
    end

    BookingsPaymentService --> DB[(PostgreSQL)]
    DB --> tbl_booking_transactions
    DB --> tbl_payment_transactions
    DB --> tbl_booking_transaction_timelines
    DB --> tbl_payment_refund_request_logs
    DB --> tbl_rewards_summary
    DB --> tbl_rewards_transactions

    BookingsPaymentService --> PaymentGateway[PaymentGatewayService]
    PaymentGateway --> Airpay[Airpay API]
    PaymentGateway --> PayU[PayU API]

    OnArrivalService --> Kafka[Kafka Queues]
    Kafka --> WebhookQueue[OnArrivalWebhookQueue]
    Kafka --> OutboundQueue[OnArrivalOutboundWebhookQueue]
    Kafka --> NotifQueue[OnArrivalNotificationQueue]
    OutboundQueue --> OnArrivalPlatform
```

---

## 6. Business Logic Summary

### Token Generation (`getToken`)

- Signs RS256 JWT (24h expiry) using OnArrival's private cert
- Payload: `sub = customer.code`, `organizationId`, `organizationCode`
- Returns `token` + `webViewUrl` (OnArrival's SSO redirect URL)

### Profile & Campaign Eligibility (`getProfile`)

- **coinKey**: `COINS` if customer has ≥ 5 effective coins, else `NO_COINS`
- **userKey**: `FIRST_TIME` if 0 completed bookings, else `RETURNING`
- **Effective coins**: Non-carded customers always get `effectiveTotalCoins = 0` — only SBM, DCB, or YesBank carded (and not closed) customers can burn coins

### Payment Initiation Validations

- `totalAmount == amountInCash + amountInCoins`
- `coinsRedeemed × COINS_CONVERSION_RATE_PER_INR ≈ amountInCoins` (float tolerance)
- No duplicate `onArrivalTransactionId` per customer
- Coins balance must cover `coinsRedeemed`
- Campaign burn/earn/discount amounts must match server-side config

### Gateway Routing

- PayU is rolled out by percentage: env `PAYU_FLIGHT_BOOKING_REDIRECTION_PERCENT`
- Older app versions are forced to Airpay regardless of rollout
- Per-customer override is supported

### Coin State Machine

```
BALANCE → HOLD       (payment initiated)
HOLD    → SPENT      (payment success)
HOLD    → BALANCE    (payment failed/timeout)
SPENT   → BALANCE    (refund processed)
```

### Refund Rules

- Trip must have ended (fulfillment date in the past)
- Refund amounts cannot exceed original paid amounts
- Idempotency enforced via `IdempotencyKey` model (header-based)
- Full refund → marks `coinsEarnedStatus = INELIGIBLE`
- Refund webhook matching is FIFO: oldest pending `PaymentRefundRequestLog` is matched first
- If no matching log exists → auto-refund flow (gateway-initiated)

### Booking Status Lifecycle

```
INITIATED → PAYMENT_SUCCESS → SUCCESS → REFUND_INITIATED → REFUNDED
                            ↓
                     FAILED / CANCELLED
```

---

## 7. Database Usage

| Table                                   | Purpose                                         | Key Columns                                                                                                                                                                        |
| --------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tbl_booking_transactions`            | Core booking record                             | `customerId`, `transactionId`, `onArrivalOrderId`, `transactionStatus`, `bookingStatus`, `coinsRedeemed`, `finalAmount`, `meta` (JSONB), `flightDetails` (JSONB) |
| `tbl_payment_transactions`            | Payment gateway record (shared across products) | `orderId`, `bookingTransactionId`, `paymentGateway`, `transactionStatus`, `modeOfPayment`, `meta` (callback data)                                                      |
| `tbl_booking_transaction_timelines`   | Immutable event log per booking                 | `bookingTransactionId`, `eventType`, `status`, `source`, `meta`                                                                                                          |
| `tbl_payment_refund_request_logs`     | Each refund API call to gateway                 | `bookingTransactionId`, `refundStatus`, `refundAmount`, used for FIFO webhook matching                                                                                       |
| `tbl_rewards_summary`                 | Coin buckets per customer (FIFO by expiry)      | Used for HOLD/SPEND/RELEASE operations                                                                                                                                             |
| `tbl_rewards_transactions`            | Coin transaction record                         | Linked to`BookingTransaction.rewardsTransactionId`                                                                                                                               |
| `tbl_onarrival_webhook_logs`          | Raw inbound webhook payloads                    | Audit trail for all OnArrival events                                                                                                                                               |
| `tbl_onarrival_outbound_webhook_logs` | Outbound webhook send status                    | Tracks retry state and permanent failures                                                                                                                                          |
| `tbl_onarrival_notification_logs`     | Raw notification payloads                       | e-ticket / invoice / cancellation events                                                                                                                                           |
| `tbl_onarrival_request_response_logs` | Outbound API call log (Library layer)           | Request + response + response time per OnArrival API call                                                                                                                          |

> **Note:** `tbl_booking_transactions.meta` (JSONB) carries a lot of runtime state including `refundDetails[]`, payment metadata, campaign tracking, and notification links. Keep this in mind when debugging.

---

## 8. External Integrations

### Airpay (Payment Gateway)

|                            | Detail                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------- |
| **Why**              | Process cash payment for flight bookings (legacy gateway)                           |
| **Initiation**       | POST to Airpay with SHA256 checksum; returns redirect URL                           |
| **Callback**         | Airpay POSTs back to our server; checksum verified before processing                |
| **Status Poll**      | `AirpayService.checkAirpayStatus()` for manual status checks                      |
| **Refund**           | POST refund request; Airpay responds asynchronously via webhook                     |
| **Failure Handling** | Callback failures →`FAILED` status + coin release; 5 Kafka retries for async ops |

### PayU (Payment Gateway)

|                            | Detail                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| **Why**              | Newer gateway with % rollout (replacing Airpay for some customers)                              |
| **Initiation**       | POST with SHA512 hash; returns`payuOrderId`                                                   |
| **Callback**         | PayU webhook → hash verified →`PaymentCallbackService`                                      |
| **Status Poll**      | `VerifyPayment` API via `PayuApiService`                                                    |
| **Refund Webhook**   | `FLIGHT_REFUND_SUCCESS/FAILED` → `BookingRefundService.handleFlightBookingRefundWebhook()` |
| **Failure Handling** | Same pattern as Airpay                                                                          |

### OnArrival Platform (Flight Booking)

|                              | Detail                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Why**                | Sends booking events (success, cancellation, rescheduling, refunds) to our system                           |
| **Inbound Webhooks**   | `POST /onarrival/v1/webhooks` authenticated via `onArrivalWebhookAuth`                                  |
| **Outbound Webhooks**  | We POST to`ON_ARRIVAL_API_BASE_URL/api/v1/payment/webhook` with API key                                   |
| **Webhook Types**      | `PAYMENT` and `REFUND` (query param `?type=`)                                                         |
| **Gateway Identifier** | Always sent as`gateway=NOVIO_GATEWAY`                                                                     |
| **Failure Handling**   | `OnArrivalOutboundWebhookQueue` retries up to 5 times; logs `PERMANENTLY_FAILED` with monitoring metric |

---

## 9. Important Files

| File                                                                                                   | Responsibility                                                         |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [start/routes/on-arrival/v1.ts](../start/routes/on-arrival/v1.ts)                                       | All route definitions with middleware assignments                      |
| [app/Controllers/Http/OnArrivalController.ts](../app/Controllers/Http/OnArrivalController.ts)           | Thin controller: extracts request data, delegates to OnArrivalService  |
| [app/Services/OnArrival/OnArrivalService.ts](../app/Services/OnArrival/OnArrivalService.ts)             | Top-level orchestrator; entry point for all business logic             |
| [app/Services/OnArrival/BookingsPaymentService.ts](../app/Services/OnArrival/BookingsPaymentService.ts) | Payment initiation flow: validation, coin hold, gateway call           |
| [app/Services/OnArrival/PaymentCallbackService.ts](../app/Services/OnArrival/PaymentCallbackService.ts) | Handles payment gateway callbacks and booking state transitions        |
| [app/Services/OnArrival/BookingRefundService.ts](../app/Services/OnArrival/BookingRefundService.ts)     | Full refund lifecycle: initiation, webhook matching, coin reversal     |
| [app/Services/OnArrival/CoinsManagementService.ts](../app/Services/OnArrival/CoinsManagementService.ts) | Low-level coin state transitions (HOLD/SPEND/RELEASE)                  |
| [app/Services/OnArrival/JwtTokenService.ts](../app/Services/OnArrival/JwtTokenService.ts)               | RS256 JWT generation and validation for SSO                            |
| [app/Services/OnArrival/OnArrivalHelperService.ts](../app/Services/OnArrival/OnArrivalHelperService.ts) | Determines if customer is "carded" and their effective coin balance    |
| [app/Services/OnArrival/BookingTimelineService.ts](../app/Services/OnArrival/BookingTimelineService.ts) | Immutable audit log writer for every booking state change              |
| [app/Services/PaymentGateway/index.ts](../app/Services/PaymentGateway/index.ts)                         | Facade routing to Airpay or PayU based on rollout %                    |
| [app/Services/PaymentGateway/AirpayService.ts](../app/Services/PaymentGateway/AirpayService.ts)         | Airpay-specific transaction, callback, and refund logic                |
| [app/Services/PaymentGateway/PayuService.ts](../app/Services/PaymentGateway/PayuService.ts)             | PayU-specific transaction, webhook, and refund logic                   |
| [app/Models/BookingTransaction.ts](../app/Models/BookingTransaction.ts)                                 | Core booking model with helper methods for resolving legacy fields     |
| [app/Models/PaymentTransaction.ts](../app/Models/PaymentTransaction.ts)                                 | Payment gateway record; holds raw callback/response data in`meta`    |
| [app/Models/BookingTransactionTimeline.ts](../app/Models/BookingTransactionTimeline.ts)                 | Append-only event log for each booking                                 |
| [app/Models/PaymentRefundRequestLog.ts](../app/Models/PaymentRefundRequestLog.ts)                       | Tracks each refund call to the gateway; used for FIFO webhook matching |
| [app/Queues/OnArrivalWebhookQueue.ts](../app/Queues/OnArrivalWebhookQueue.ts)                           | Processes inbound OnArrival events asynchronously via Kafka            |
| [app/Queues/OnArrivalOutboundWebhookQueue.ts](../app/Queues/OnArrivalOutboundWebhookQueue.ts)           | Sends payment/refund webhooks to OnArrival; retries on failure         |
| [app/Queues/OnArrivalNotificationQueue.ts](../app/Queues/OnArrivalNotificationQueue.ts)                 | Processes e-ticket, invoice, and cancellation notifications            |
| [app/Libraries/OnArrival/index.ts](../app/Libraries/OnArrival/index.ts)                                 | HTTP client wrapper for outbound OnArrival API calls                   |
| [app/Validators/Requests/OnArrival/](../app/Validators/Requests/OnArrival/)                             | Request validators for all OnArrival APIs                              |
| [contracts/types/OnArrival.ts](../contracts/types/OnArrival.ts)                                         | All TypeScript response/request types for this module                  |
| [contracts/enums/OnArrival.ts](../contracts/enums/OnArrival.ts)                                         | Enums:`RefundTypeEnum`, `PaymentGatewayEnum`, etc.                 |

---

## 10. Debugging Guide

### Entry Points by Symptom

| Symptom                                 | Start Here                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Payment not initiating                  | `BookingsPaymentService.initiatePayment()` — check validators + coin balance                               |
| Coins not deducted                      | `CoinsManagementService.convertHoldToSpent()` — check `RewardsSummary`                                   |
| Booking status stuck at PAYMENT_SUCCESS | `OnArrivalWebhookQueue` — check for `FLIGHT_BOOKING_SUCCESS` event processing                            |
| Refund not credited                     | `BookingRefundService.handleFlightBookingRefundWebhook()` — check FIFO match                               |
| Outbound webhook failing                | `OnArrivalOutboundWebhookQueue` — check `tbl_onarrival_outbound_webhook_logs` for `PERMANENTLY_FAILED` |
| Wrong gateway (Airpay vs PayU)          | `PaymentGatewayService.initiateTransaction()` — check env `PAYU_FLIGHT_BOOKING_REDIRECTION_PERCENT`      |

### Key Logs & Tables to Check

1. **`tbl_booking_transaction_timelines`** — first stop; gives a full chronological event history per booking
2. **`tbl_booking_transactions.meta`** — contains `refundDetails[]`, gateway meta, notification links
3. **`tbl_onarrival_webhook_logs`** — raw inbound webhook payloads from OnArrival
4. **`tbl_onarrival_outbound_webhook_logs`** — outbound webhook send history + retry count
5. **`tbl_onarrival_request_response_logs`** — every HTTP call made to OnArrival's API with timing
6. **New Relic** — monitoring codes are in `contracts/enums/MonitoringCodeEnum.ts` (look for `ONARRIVAL_*`)

### Common Failure Points

- **Stale idempotency key** — Refund endpoint returns cached 200 for duplicate requests; intentional.
- **Coin HOLD not released** — If payment gateway call fails mid-transaction, check if DB transaction was rolled back cleanly.
- **FIFO mismatch on refunds** — If `PaymentRefundRequestLog` entries are missing or the `refundId` is wrong, webhook matching will fall into auto-refund path.
- **JWT cert mismatch** — SSO token failures usually mean the OnArrival public/private cert in config is outdated.
- **App version gate for PayU** — If a customer on an old app version reports Airpay issues, confirm the version threshold in `PaymentGatewayService`.

---

## 11. Extension Guide

### Adding a New API

1. Add route in `start/routes/on-arrival/v1.ts` with appropriate middleware
2. Create a validator in `app/Validators/Requests/OnArrival/`
3. Add controller method in `OnArrivalController` (thin — only request/response)
4. Add service method in `OnArrivalService` or a sub-service
5. Add response type to `contracts/types/OnArrival.ts`
6. Update Swagger documentation

### Handling a New Inbound Webhook Event

1. Add the event name to the switch/case in `OnArrivalWebhookQueue.process()`
2. Add corresponding handler in `PaymentCallbackService` or a new service
3. Record a timeline event via `BookingTimelineService.recordEvent()`
4. Send outbound webhook if needed via `OnArrivalOutboundWebhookQueue`

### Adding a New DB Column to BookingTransaction

1. Create a migration: `node ace make:migration add_<column>_to_booking_transactions`
2. Add `@column()` decorator to `BookingTransaction` model
3. If it's a meta/JSONB field, update `BookingTransactionMetaType` (all keys optional)
4. Update create/update validators if exposed via API

### Modifying Campaign Validation Logic

- Campaign rules live in `BookingsPaymentService.validateSelectedCampaigns()`
- Campaign config is fetched per customer — check `OnArrivalService.getProfile()` for how `campaignOffers` are built
- Always validate amounts server-side; never trust client-sent amounts

### Adding a New Payment Gateway

1. Create `app/Services/PaymentGateway/<NewGateway>Service.ts`
2. Add routing logic in `PaymentGatewayService.initiateTransaction()`
3. Add `PaymentGatewayEnum` entry in `contracts/enums/OnArrival.ts`
4. Implement callback handler calling `PaymentCallbackService`
5. Implement refund routing in `PaymentGatewayService.initiateTransactionRefund()`

---

*This document covers the OnArrival module as of the current codebase state. For deeper understanding of the rewards/coin system, refer to the RewardsSummary and RewardsTransaction module documentation.*
