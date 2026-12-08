# Architecture & Migration Blueprint: Reward-Service v2

## 1. Executive Summary & Revised Phasing Strategy

Following your clarification, the migration roadmap is organized into two distinct phases:

- **Phase 1 Scope**:
  1. **Coins Ledger**: Balances, FIFO expiration buckets, Ledger audit trails, Earn/Burn accounting.
  2. **Promotional Coins**: Admin CSV batch uploads, distribution, and expiration lifecycle.
  3. **Reward Vouchers (Redemption Catalog)**: `VoucherMasterV2`, `CustomerReward`, third-party vendor APIs (Hubble, Edenred, Qwikcilver), async assignment queues.
  4. **Spend Vouchers (Milestone / Card Spend Vouchers)**: `SpendVoucherMaster`, `SpendVoucherCode` pool, `CustomerSpendVoucher` entitlement lifecycle and claim flows.
  5. **Bank Earn Sync**: SFTP / Webhook processing remains in `customer-api`, emitting events to `reward-service` via Transactional Outbox + Kafka.
  6. **Coin Reservation Bridge**: Expose `Hold`, `Capture`, and `Release` APIs for `OnArrival` in `customer-api`.

- **Phase 2 Scope**:
  - **OnArrival Migration**: Travel booking lifecycle, flight/hotel itineraries, PNRs, passenger manifests, and travel cancellations/refunds.

> [!TIP]
> **Why deferring OnArrival to Phase 2 is the correct architectural decision:**
> 1. **Eliminates High-Risk Blast Radius**: Isolates the 1,557 lines of untested [`BookingRefundService`](file:///Users/apple/projects/customer-api/app/Services/BookingRefundService.ts) and complex PNR refund logic from the Phase 1 launch.
> 2. **Prevents Circular Service Dependencies**: Avoids turning `novio-api` into an awkward pass-through gateway that has to be called *back* synchronously for payment processing.
> 3. **Clear Domain Focus**: Allows `reward-service` to be built purely as a high-performance **Loyalty, Coins & Voucher Platform**.
> 4. **De-risks Phase 2**: In Phase 1, `OnArrival` will integrate with `reward-service` over a well-defined `Hold / Capture` API. When Phase 2 begins, the rewards interface will already be battle-tested in production.

---

## 2. Phase 1 Architecture: Unified Rewards & Voucher Engine

In Phase 1, `reward-service` becomes the single source of truth for **all loyalty currencies and voucher assets**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          REWARD-SERVICE (v2)                           │
│                                                                        │
│  ┌───────────────────────────────┐   ┌──────────────────────────────┐  │
│  │         COINS ENGINE          │   │        VOUCHER ENGINE        │  │
│  │                               │   │                              │  │
│  │ • Core Ledger & FIFO Buckets  │   │ • Reward Vouchers (Catalog)  │  │
│  │ • Promotional Coins & Expiry  │   │   (VoucherMasterV2 / Hubble) │  │
│  │ • Earn Consumer (Kafka)       │   │ • Spend Vouchers (Milestones)│  │
│  │ • 2-Phase Hold/Capture API    │   │   (SpendVoucherMaster / Code)│  │
│  │ • Bank Burn Sync (SBM/DCB)    │   │ • Inventory & Claim Flow     │  │
│  └───────────────────────────────┘   └──────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
                               ▲                      ▲
                  REST / gRPC  │                      │ Kafka Events /
             (Hold / Capture)  │                      │ Outbox
                               │                      │
┌──────────────────────────────┴──────────────────────┴──────────────────┐
│                   CUSTOMER-API (Monolith / BFF)                        │
│                                                                        │
│ • User Authentication & Profile   • Bank Card Management (SBM/DCB/IOB) │
│ • OnArrival Travel (Flight/Hotel) • Spend Milestone Evaluator (Crons)  │
│ • Payment Gateways (Airpay/PayU)  • Transactional Outbox (Rewards)     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Deep Dive: Spend Vouchers vs Reward Vouchers in Phase 1

Both voucher types will live in `reward-service`, but they operate on fundamentally different acquisition mechanics:

| Attribute | Reward Vouchers (`VoucherMasterV2`) | Spend Vouchers (`SpendVoucherMaster`) |
|---|---|---|
| **Acquisition Mode** | Customer **burns coins** (or coins + cash co-pay) from their wallet. | Customer **earns entitlement** by hitting banking/card milestones (e.g., FD amount > 10k, card issuance, monthly spend threshold). |
| **Code Generation** | **Dynamic / On-Demand**: Generated via vendor APIs (Hubble, Edenred, Qwikcilver) asynchronously. | **Pre-Uploaded Pool**: Pulled from existing pool of voucher codes in [`SpendVoucherCode`](file:///Users/apple/projects/customer-api/app/Models/SpendVoucherCode.ts). |
| **Fulfillment Flow** | Queued in `RewardsAssignmentQueue` $\rightarrow$ Vendor API $\rightarrow$ Assigned. | Customer qualifies $\rightarrow$ Entitlement created $\rightarrow$ Customer clicks "Claim" on App $\rightarrow$ Code unlocked. |
| **Domain Boundary** | Fully self-contained in `reward-service`. | Qualification logic stays in `customer-api` (needs card/FD data); entitlement storage, inventory, and claiming live in `reward-service`. |

### Spend Voucher Interaction Pattern:
1. **Milestone Evaluation (in `customer-api`)**:
   - The cron [`spend-voucher:assign`](file:///Users/apple/projects/customer-api/commands/SpendVoucherAssign.ts) or bank statement parser evaluates card issuance, FD amount, and spend thresholds using [`SbmCustomerDetail`](file:///Users/apple/projects/customer-api/app/Models/SbmCustomerDetail.ts), [`DcbCustomerDetail`](file:///Users/apple/projects/customer-api/app/Models/DcbCustomerDetail.ts), and [`IobCustomerDetailsNovio`](file:///Users/apple/projects/customer-api/app/Models/IobCustomerDetailsNovio.ts).
2. **Entitlement Dispatch**:
   - `customer-api` writes an entitlement event to `rewards_outbox`:
     ```json
     {
       "eventType": "SPEND_VOUCHER_QUALIFIED",
       "customerId": 10542,
       "voucherMasterId": "FUEL_500_OCT",
       "voucherType": "FUEL",
       "expiryDate": "2026-11-30",
       "lender": "DCB"
     }
     ```
3. **Entitlement Creation & Claim (in `reward-service`)**:
   - `reward-service` creates a `CustomerSpendVoucher(status: QUALIFIED)`.
   - When the user opens their Rewards screen and clicks **"Claim Voucher"**:
     - `POST /v1/spend-vouchers/:id/claim` is handled directly by `reward-service`.
     - `reward-service` locks a code from `SpendVoucherCode(status: ACTIVE)` using `SELECT ... FOR UPDATE`, assigns it to the customer, sets status to `CLAIMED`, and emits analytics events to CleverTap/MixPanel.

---

## 4. Phase 1 Bridge for OnArrival: 2-Phase Hold & Settle

Since OnArrival remains in `customer-api` during Phase 1, `reward-service` provides a clean reservation interface:

```mermaid
sequenceDiagram
    autonumber
    actor User as Mobile App
    participant OA as customer-api (OnArrival)
    participant RS as reward-service (Coins)
    participant PG as Payment Gateway

    User->>OA: POST /onarrival/bookings/initiate (Coins + Cash)
    activate OA
    
    OA->>RS: POST /v1/coins/hold
    Note over RS: Locks user FIFO balance.<br/>Creates hold record with 15m TTL.
    RS-->>OA: { holdId: "hld_987", status: "HELD" }
    
    OA->>OA: Create BookingTransaction(status: PENDING, holdId: "hld_987")
    OA->>PG: Initiate Cash Payment (Airpay/PayU)
    PG-->>OA: Checkout URL / Token
    OA-->>User: Open Payment Screen
    deactivate OA

    User->>PG: Complete UPI / Card Payment
    PG->>OA: Payment Callback / Webhook (Success)
    activate OA
    OA->>OA: Confirm PNR / Airline Ticket
    
    OA->>RS: POST /v1/coins/capture { holdId: "hld_987" }
    activate RS
    Note over RS: Converts HOLD -> SPENT.<br/>Triggers async SBM/DCB burn sync.
    RS-->>OA: { status: "CAPTURED" }
    deactivate RS

    OA->>OA: Update BookingTransaction(status: CONFIRMED)
    OA-->>User: Booking Confirmed Notification
    deactivate OA
```

### Safety & Edge Case Guarantees:
- **Abandoned / Failed Payments**: If the user drops off or payment fails, `OA` calls `POST /v1/coins/release { holdId }`.
- **Network Timeout / Crash**: If neither capture nor release is received within 15 minutes, `reward-service`'s internal TTL reaper automatically releases the hold (`RELEASE_HOLD`). No customer coins are ever permanently locked.
- **Post-Trip Fulfillment**: When the trip is completed, `OnArrival` emits `BOOKING_FULFILLED` $\rightarrow$ `reward-service` awards fulfillment coins (`FULFILLMENT_EARN`).
- **Cancellations / Partial Refunds**: [`BookingRefundService`](file:///Users/apple/projects/customer-api/app/Services/BookingRefundService.ts) (in `customer-api`) calculates passenger-level refundable coins and calls `POST /v1/coins/credit` (`REVERSE_BURN`).

---

## 5. Bank Earn & Burn Clarifications (Locked In)

1. **Bank Earn Ingestion**:
   - Stays in `customer-api` (Banking domain owns SFTP, encryption, file parsing, and Card $\leftrightarrow$ Customer mapping).
   - Syncs to `reward-service` via **Transactional Outbox $\rightarrow$ Kafka $\rightarrow$ Idempotent Earn Consumer**.
2. **SBM Coin Expiry**:
   - **Do NOT call `sbmRewardsBurn` API on expiry.** That API is strictly for merchant redemptions. Expiry only applies to Novio-funded promotional coins.
3. **DCB Coin Expiry**:
   - **Do NOT add rows to [`DcbBurnRewardsRow`](file:///Users/apple/projects/customer-api/app/Models/DcbBurnRewardsRow.ts) on expiry.** Those rows generate the daily SFTP file to bill DCB bank for real goods received.
4. **Voucher Versioning Gap**:
   - Legacy `VoucherMaster` references will be frozen in `customer-api` as read-only.
   - `reward-service` strictly adopts [`VoucherMasterV2`](file:///Users/apple/projects/customer-api/app/Models/VoucherMasterV2.ts) as the sole canonical model.

---

## 6. Phase 2 Migration Roadmap (OnArrival)

Once Phase 1 is stable and running in production:

1. **Standalone Booking Service Extraction**:
   - Extract `OnArrival` into a dedicated travel/fulfillment service (`travel-service`).
   - Move travel-specific models: `BookingTransaction`, `BookingTransactionTimeline`, supplier integrations, PNR management, and [`BookingRefundService`](file:///Users/apple/projects/customer-api/app/Services/BookingRefundService.ts).
2. **Standardized Loyalty Client**:
   - The newly extracted `travel-service` continues to use the exact same `Hold / Capture / Release` API already established in Phase 1.
3. **Zero Rewards Code Touch**:
   - `reward-service` will require **zero code changes** during Phase 2, because travel concerns are completely decoupled from rewards accounting.

---

## 7. Implementation Log (Coin Ledger, built in `novio-reward-service`)

Everything below was built and locally tested in isolation, before Phase 2 (traffic redirection) began. See §8 for the actual cutover — `customer-api` has since been modified as described there.

1. **Coin Ledger schema (6 tables)**: `tbl_rewards_transactions`, `tbl_rewards_summary`, `tbl_rewards_transaction_breakups`, `tbl_rewards_sub_transactions`, `tbl_earned_rewards_queue_logs`, `tbl_rewards_transaction_reprocess_queue_logs`. All hand-written Lucid models (matching `novio-upi-service`'s convention, excluded from schema codegen) rather than the scaffold's default codegen path.
2. **Kafka layer rebuilt to match `novio-upi-service`'s real architecture**: single shared `CoreGroupConsumer` (one consumer group, `Map<topic, handler>` dispatch) replacing an initial `BaseKafkaQueue`-per-topic design that, while functional, diverged from the team's established pattern.
3. **Business logic faithfully ported from `customer-api`'s real `EarnedRewardsService` / `RewardsTransactionService`** (not re-invented): idempotent EARN ingestion (DB unique constraint, not an upstream dedup key), same-day revert-and-replace for corrected bank resends, per-source `RewardsSummary` bucketing, resummed-from-ledger balance (never blindly incremented), multi-bucket priority draw-down on BURN with one `RewardsTransactionBreakup` row and one `usage-sync-back` Kafka event per source drawn from.
4. **`CustomerCardTierCache` (new)**: `tbl_customer_card_tier_cache` — `customerId`, `novioCode`, a per-lender `cardSummary` JSON (`sbm`/`dcb`/`yesBank`/`iob`), `cardIssuedDate`, `userCategory`, `accountStatus`. Closes the previously-flagged gap where DCB's `entityId` (needed on the burn sync-back event so `customer-api`'s SFTP job can write its own `DcbBurnRewardsRow`) had no home — `SpendCoinsService.burn()` now looks it up from this cache automatically instead of accepting it as a manual test parameter. Verified live: seeded a cache row, ran a DCB earn + burn, confirmed the debit breakup drew from the DCB bucket with the cache's `entityId` picked up without being passed in.
5. **Explicitly deferred, not oversights**: CleverTap/Mixpanel analytics events, `balanceBefore`/`balanceAfter` transaction tracking, the Voucher / Spend Voucher model groups (18 of the original 24 Coin+Voucher tables). (Promotional coin buckets and `RewardMilestoneService` bonus allocation were deferred at the time this was written — since built, see §8.)

---

## 8. Implementation Log — Phase 2 Cutover (EARN paths, migrated from `customer-api`)

Per the explicit instruction that this is a **migration**, not a redesign: every path below keeps its original trigger (Kafka consumer, cron, webhook, admin upload) unchanged in `customer-api` and only replaces the final local ledger-write call with a Kafka forward to `novio-reward-service`, which now owns that write. The real business logic (revert-and-replace, cap-clamping, points summing, Promo bucket creation) was read from the actual `customer-api` source and ported as-is — nothing invented. Methods retired by this cutover are **commented out in place in `customer-api`, not deleted**, until the cutover is confirmed stable in production.

1. **UPI earn** (`UpiTransactionRewardConsumerHandler`, `UpiTransactionService.ts`): forwards to `reward-upi-earn-forward-topic` → reward-service's `UpiRewardHandler` → ported `creditNovioCoinsForOliveUpiTransaction` (daily-cap re-clamp + `upiTransactionId` idempotency, unchanged). `RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction` commented out in `customer-api`.
2. **SBM earn** (`EarnedRewardsQueue`): forwards to `reward-earn-trigger-topic` → reward-service's `EarnedRewardsHandler` (already built, matched this shape exactly — no reward-service changes needed). `sourceReference` composed as `${sourceRewardsQueueLogId}-${customerMobile}` since SBM's raw payload has no per-customer reference of its own. `EarnedRewardsService.updateRewardCoins` commented out.
3. **DCB earn** (`DcbEarnedRewardsQueue`, per valid row): forwards to `reward-dcb-earn-trigger-topic` → new `DcbEarnedRewardsHandler`. Required extending reward-service's `revertRewardsEarnedTransactions` with the real DCB-specific `transactionId`+`entityId` scoping filter, which the earlier port was missing. File download/parse/report/email bookkeeping stays entirely in `customer-api`, untouched.
4. **IOB earn** (`IobWebhookQueue`, `BANKING_CREDIT_CARD_REWARDS` event): forwards to `reward-earn-credit-topic` → new `EarnCreditHandler` (plain credit, no revert/summing/cap logic — matches the real handler exactly, whose revert call is itself commented out/dormant in `customer-api` today; this migration keeps that dormant state rather than "fixing" it).
5. **Promo bucket mechanism (new in reward-service)**: `handleTransaction`'s `PROMO_EARNED` branch was not built until this phase. Added `RewardsTransactionService.creditPromoRewardsTransaction` (fresh, time-bound `RewardsSummary` per grant — type `PROMOTIONAL`, `startDate`/`endDate`, free-text `source` — never resummed, unlike the per-source bucket path) and a `PROMO_EARNED` purpose value. Relaxed the `source` column's TS type on both `RewardsTransaction`/`RewardsSummary` models from the `RewardsSourceEnum` to plain `string`, matching the real DB column (a varchar with no enum constraint) — Promo rows store free text like `"Refer and Earn"`/`"Milestone Bonus"` there.
6. **Referral earn** (`ReferEarnCoinsProcessQueue`), **milestone bonus** (`RewardMilestoneService.markMilestonesAchievedAndBonusGranted`), and **admin promo-coin upload** (`PromotionalCoinQueue`) all forward to `reward-promo-earn-credit-topic` → new `PromoEarnCreditHandler`. All three real call sites used the exact same `PROMO_EARNED` branch, confirmed by reading the source. `PromotionalCoinQueue`'s cutover is typecheck-verified but not yet live end-to-end tested (the underlying `creditPromoRewardsTransaction` mechanism was proven via the referral and milestone tests, which share the identical code path).
7. **Deliberately left in `customer-api`, not migrated**: OnArrival booking earn (`CoinsManagementService`) — tightly coupled to the `BookingTransaction`/timeline DB transaction and uses `RewardsSourceEnum.FLIGHTS` (a value dropped from reward-service's scope); OnArrival was always slated as its own later-phase migration, not a side effect of this EARN cleanup.
8. **Known correctness gap, explicitly accepted rather than silently left**: `customer-api`'s own read paths (`CustomerWalletService`, `RewardsController.getRewardsTransactionHistory`, `RewardsService.getCustomerRewardsBalance`, admin dashboards, `RewardMilestoneService`'s own eligibility checks) still query `customer-api`'s **local** `RewardsTransaction`/`RewardsSummary` tables directly. Those tables no longer receive writes for any of the 7 EARN sources above. Any customer earning coins through these paths will show correctly in `reward-service`'s ledger but will look stale/missing on `customer-api`'s own wallet, transaction-history, and admin screens until those read paths are also redirected to query `reward-service`. Decision made explicitly: continue migrating writes first, fix reads in a dedicated later pass — not an oversight.
9. **Also a known gap, consistent across every migrated EARN path**: the automatic post-credit side effects that used to run inside `customer-api`'s local `creditRewardsTransaction`/`handleTransaction` wrapper — `updateBalanceBeforeAndAfterValue`, `RewardsSummaryService.triggerRewardsSummaryEvents` (CleverTap/Mixpanel), and the automatic `RewardMilestoneService.handleRewardBonusAllocation(customerId)` check — no longer fire for SBM/UPI/IOB/DCB/referral/promo/milestone credits, since the local `RewardsTransaction` row they depended on no longer exists in `customer-api`. Same class of gap as item 8, called out per-path in the commit history above rather than only here.
10. **Live end-to-end verified** (seeded real local data, ran the actual code path, confirmed DB state, cleaned up test data): UPI (plain credit, cap-clamp, idempotency replay), SBM (`points_type` summing), DCB (revert-and-replace scoped to `transactionId`+`entityId`), IOB (plain credit), referral earn and milestone bonus (Promo bucket creation, two independent time-bound buckets, not resummed).
11. **Root-caused the `'Registration'` historical Promo source (2026-09-27)**: 4,034 of 4,040 historical Promo rows were a signup/welcome-bonus flow, confirmed via `git log -S` to be dead code — deliberately removed in commit `5fed39e59` ("stop issuing coins in customer registration #3093") on 2026-09-08. No live trigger exists to migrate; it's pure history.
12. **Migrated `reward:expire-promotional-coins`** (customer-api's `ExpirePromotionalCoins` cron) to reward-service natively — no Kafka hop needed, since it's fully self-contained (only reads/writes reward-service's own Promo buckets). Live-tested: seeded an expired test bucket, confirmed correct debit + `EXPIRED` status flip.
13. **Backfilled historical Coin Ledger data**: built `reward:backfill-coin-ledger-history`, an idempotent (via a new `legacy_id` column on all three tables), re-runnable one-time migration copying pre-cutover `RewardsTransaction`/`RewardsSummary`/`RewardsTransactionBreakup` rows for the already-migrated sources/purposes from `customer-api` into `reward-service`. Run against local dev data: 4,044 summaries, 4,757 transactions, 4,757 breakups migrated, zero skipped, values/timestamps verified exact to the millisecond. Not yet run against real production/staging data — that's a separate decision.

---

## 9. Implementation Log — BURN (voucher-purchase spend), migrated 2026-09-27

Unlike every EARN path (async via Kafka — nobody is waiting), a voucher purchase is synchronous: the customer is waiting on the result. This required reward-service's **first HTTP API** (`/internal/v1/burn/*`, protected by a new `x-api-key` internal-auth middleware) instead of a Kafka forward.

1. **Real hold→spent state machine rebuilt in reward-service**: the earlier `SpendCoinsService.burn()` (a single-step debit, built early in this project before the real BURN flow was read in detail) has been **replaced entirely** by `RewardsBurnTransactionService`, a faithful port of customer-api's real `getCoinRedemptionDetails`/`initiateRewardPurchaseTransaction`/`completeRewardPurchaseTransaction`/`cancelRewardTransaction`/`refundRewardPurchaseTransaction`/`updateRewardRefundStatusToSuccess`. Coins go on **hold** at initiate time (multi-bucket priority draw-down: Promo buckets first, then soonest-expiring), and only move to **spent** once `complete` is called — matching the real system's two-phase mechanic exactly, which the earlier single-step version did not have.
2. **`RewardsTransactionStatusEnum` extended** to the 5 statuses actually relevant to voucher purchase (`IN_PROGRESS`, `REFUND_INITIATED`, `REFUND_SUCCESS`, `COMPLETED`, `FAILED`) — the other 3 real values (`PAYMENT_SUCCESS`/`PARTIALLY_REFUNDED`/`FULLY_REFUNDED`) are OnArrival-booking-specific per customer-api's own comments, out of scope here.
3. **5 real customer-api call sites migrated** to a new `RewardServiceBurnClient` (synchronous HTTP, `x-api-key` auth): `RewardsService.purchaseRewardsVoucher`/`purchaseRewardsVoucherV2` (initiate), `RewardsAssignmentQueue` (complete on vendor success, refund-guard chain on failure), `PayuService`/`AirpayService`'s 8 combined webhook call sites (cancel/refund on payment status changes — including PayU's real refund-before-payment-update ordering quirk, preserved not "fixed"), and `RewardsTransactionReprocessQueue` (cancel/refund for stuck transactions).
4. **New cross-service correlation**: `PaymentTransaction.rewardServiceTransactionId` (new nullable column) replaces the old local `RewardsTransaction.transactionId` FK — set once from the initiate call's response, read by every later step instead of a local lookup.
5. **The "no refund for completed transactions" guard** moved server-side into reward-service's `markRefundInitiated` (`RefundNotAllowedError` → 422), since customer-api no longer has the transaction status locally to check itself.
6. **`RewardsAssignmentQueue`'s voucher metadata source changed**: it used to read `rewardTransaction.meta?.voucher` from the local (now-removed) transaction row; now reads `VoucherMaster` directly by `voucherId` — customer-domain data that always belonged there, not something that needed to travel through the reward transaction.
7. **New consumer built for the previously-unused loop**: `UsageSyncBackProducer` (built early in this project) had no consumer on customer-api's side until now. Added `RewardUsageSyncBackConsumerHandler` + `EarnedRewardsService.syncCoinBurnFromRewardService()` (a new method — the existing `updateCoinRedemption()` still serves OnArrival, untouched, since it depends on a local `RewardsTransaction` row that still exists for that domain). Fires the real SBM live burn API call / DCB burn-file-row creation, sourced directly from the sync-back event instead of re-deriving it from local tables.
8. **Real schema bug found and fixed**: `tbl_dcb_burn_rewards_rows.reward_transaction_id` had a DB-level foreign key to the local `RewardsTransaction` table with `ON DELETE CASCADE` — this can never resolve for a migrated burn's cross-service id, so every DCB burn-sync would have failed silently. Dropped via migration; confirmed live.
9. **Live end-to-end verified**: full initiate→hold→complete→hold-to-spent cycle (real Promo bucket, real coin math), cancel (hold released, never spent), and the new usage-sync-back loop (real `DcbBurnRewardsRow` created via the actual new consumer logic, correct `reward_transaction_id` cross-reference). Not yet tested: the full HTTP round-trip through a real voucher purchase controller call (would require live PaymentGateway/vendor API interaction) — the BURN engine and the cross-service wiring were tested at the boundary each piece owns.
10. **The 6 real BURN methods commented out in place** in customer-api's `RewardsTransactionService.ts` (not deleted) — confirmed zero remaining callers outside the now-migrated 5 sites and OnArrival's own separate methods.
11. **Not started**: OnArrival spend, and the full BURN backfill (historical burn/debit rows for the 4 bank sources were already covered by the EARN-phase backfill's broad `source IN (...)` filter, but Promo-bucket burns and OnArrival burns were not).
12. **`sync:customer-rewards-balance` migrated (2026-09-27)** — a real gap found only because it was explicitly asked about, not caught proactively: this ops recompute tool (rebuilds a customer's ledger from their own transaction/breakup history) was still directly rewriting customer-api's local tables, which no longer hold current data for migrated sources. Ported line-for-line to reward-service as `reward:sync-customer-rewards-balance`, preserving every rule exactly — including the asymmetric one where SBM credits accumulate onto a summary's balance but every other source's credit *overwrites* it, and the explicit exclusion of `PROMO_EXPIRED` debits from reducing balance/spent. customer-api's copy now throws a clear "moved" error instead of silently operating on stale data; original logic commented out in place, not deleted. **Live-verified against real backfilled data**: deliberately corrupted a real customer's UPI summary (`balance=99999, hold=123, spent=456`), ran the migrated command, and it recomputed `balance=90` — confirmed correct by manually tracing all 6 breakups against the real asymmetric rule (10, 100, 100, 100, 100, 90 → non-SBM source overwrites, so the last value wins), not a bug. The pre-existing `500` this replaced was itself drifted real-world data — exactly the class of problem this tool exists to fix. Restored the test customer's data afterward.
13. **A second real backfill gap found and fixed while building the read redirect (below)**: the backfill's transaction filter (`source IN (...) OR purpose IN ('PROMO_EARNED','PROMO_EXPIRED')`) missed voucher-purchase BURN debits that draw from a migrated bucket, since a burn transaction's own `source` column is `NULL`, not a bank/promo label. A first manual check for this (`WHERE source NOT IN (...)`) came back clean, which was itself wrong — Postgres's three-valued logic means `NULL NOT IN (...)` evaluates to `NULL`, not `true`, silently excluding exactly the rows in question from that check. Fixed the backfill to instead check whether a transaction's *breakups* touch a migrated summary (the reliable signal, not the transaction's own source/purpose). Re-running found **363 previously-missed real historical transactions**; backfilled them for real (now 5,120 transactions / 5,121 breakups total, up from 4,757/4,757). Also added a defensive `source IS DISTINCT FROM 'Travel Promo Coins'` exclusion throughout, since OnArrival's own `PROMO_EARNED` rows share that purpose value and must never be backfilled (confirmed zero such rows exist today, but the filter was structurally capable of catching them).

---

## 10. Implementation Log — read-path redirect (partial), 2026-09-27

The gap flagged back in §8 item 8: customer-api's own wallet/balance reads still queried only local tables, which had gone stale for every migrated source. Fixed for the three balance-scoped methods; transaction history is **not done** (see below).

1. **New reward-service read API** (`/internal/v1/customers/:id/*`, same `x-api-key` auth as BURN): `balance` (promo/regular split, faithful port of `getCustomerRewardsBalance`), `monthly-earned?month=current|previous` (promo/rewards/total split, faithful port of `get{Current,Previous}MonthEarnedCoins`), `current-month-coin-spent` (faithful port of the `VOUCHER_PURCHASE` sum inside `CustomerWalletService.getCustomerRewardsSummary`).
2. **The merge principle applied throughout**: reward-service answers for everything it owns (SBM/UPI/DCB/IOB, non-travel Promo); customer-api's local queries were narrowed to *only* what's still genuinely local (OnArrival's `FLIGHTS`-sourced buckets and `Travel Promo Coins`), and the two numbers are added together. Getting this boundary exactly right — not double-counting, not under-counting — was the bulk of the work; see items 3–4 below for how imprecise the naive version of "just call reward-service" would have been.
3. **`getCustomerRewardsBalance`**: local `RewardsSummary` query narrowed with `source NOT IN ('SBM','UPI','DCB','IOB')` and `(type != PROMOTIONAL OR source = 'Travel Promo Coins')`, then added to reward-service's number. `travelPromoCoins` stays purely local (never migrated).
4. **`getCurrentMonthEarnedCoins`/`getPreviousMonthEarnedCoins`**: same exclusion principle applied to the local `RewardsTransaction` sum (`REWARDS_EARNED` is now exclusively a migrated-source purpose; `PROMO_EARNED` is local only for `Travel Promo Coins`), merged with reward-service's response.
5. **`CustomerWalletService.getCustomerRewardsSummary`**: `previous_month_earned` uses the same local-exclusion principle merged with reward-service's new `totalEarned` field (a broader all-purpose sum than the promo/rewards split, needed because this real query doesn't filter by purpose at all — includes UPI's own earn purposes too). `current_month_spent` is fully redirected to reward-service with zero local contribution, since `VOUCHER_PURCHASE` debits are now exclusively created there.
6. **Live-verified against real data** for all three: balance (`34,600` promo coins matched exactly against a direct DB check), monthly-earned (`30,000` promo-earned matched), and the full merged wallet summary (`currentMonthCoinSpent: 150` matched a real customer's actual current-month voucher purchase).
7. **Not done — `getRewardsTransactionHistory`**: this is a materially harder problem than the balance methods, since it's a paginated, chronologically-sorted list that can span both databases (a customer's history now includes reward-service-owned voucher purchases/EARN credits *and* customer-api-owned OnArrival bookings). A correct implementation needs to fetch candidate pages from both sources and merge-sort them, not just sum two numbers. Left as the next piece of read-path work, not started.
8. **Admin dashboards** (`AdminRewardsService.getRewardsCoins`/`getRewardsTransactionHistory`) — not touched; they delegate to the same methods above, so `getRewardsCoins` (which calls `getCustomerRewardsBalance`) already benefits from the fix, but `getRewardsTransactionHistory` still has the same gap as item 7.
