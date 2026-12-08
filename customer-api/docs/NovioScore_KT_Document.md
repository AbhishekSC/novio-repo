# Novio Score Module - Knowledge Transfer (KT) Document

## Customer API - Novio Score Complete Implementation

**Version:** 1.0  
**Last Updated:** March 13, 2026  
**Author:** Mrinal Singh  
**Scope:** Novio Score Display, Plans, Transactions, Video/PDF Generation, Credit Factors

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Key Files & Their Responsibilities](#3-key-files--their-responsibilities)
4. [Database Schema](#4-database-schema)
5. [API Endpoints Reference](#5-api-endpoints-reference)
6. [Screen Flow Logic](#6-screen-flow-logic)
7. [Plan Purchase Flow](#7-plan-purchase-flow)
8. [Credit Score Details Display](#8-credit-score-details-display)
9. [Credit Score Drivers (5 Factors)](#9-credit-score-drivers-5-factors)
10. [Video Generation](#10-video-generation)
11. [PDF Report Generation](#11-pdf-report-generation)
12. [Invoice Generation](#12-invoice-generation)
13. [Score History & Progress Tracking](#13-score-history--progress-tracking)
14. [Personal Info Capture](#14-personal-info-capture)
15. [Transaction History](#15-transaction-history)
16. [Integration with Bureau Module](#16-integration-with-bureau-module)
17. [Event Tracking](#17-event-tracking)
18. [Common Modifications Guide](#18-common-modifications-guide)
19. [Troubleshooting Guide](#19-troubleshooting-guide)

---

## 1. Overview

The Novio Score module is the **customer-facing credit score feature** that displays bureau data in a user-friendly format. It handles plan purchases, video reports, PDF reports, and credit score analysis.

### Core Responsibilities:
- ✅ Display credit score and analysis to customers
- ✅ Manage Novio Score plans (Basic, Portfolio, Premium)
- ✅ Handle plan purchase transactions via Airpay
- ✅ Generate video reports for credit score
- ✅ Generate PDF reports
- ✅ Generate invoices for plan purchases
- ✅ Track score history and progress
- ✅ Display 5 credit score drivers (factors)

### Dependency on Bureau Module:
- Bureau module fetches and stores raw bureau data
- Novio Score module reads bureau summary data for display
- Uses `BureauApiService.getBureauSummary()` to get processed data

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           MOBILE APP (Frontend)                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      API ENDPOINTS (NovioScoreController)                   │
│                                                                             │
│  GET  /get-screen              POST /plan/purchase                          │
│  GET  /plans                   GET  /transaction-status/:orderId            │
│  GET  /details                 GET  /ntc-details                            │
│  GET  /driver-details/:driver  GET  /transaction-history                    │
│  POST /generate-video          GET  /get-status (video)                     │
│  GET  /video-list              POST /generate-pdf-report                    │
│  GET  /get-pdf-status          GET  /invoice/:planId                        │
│  POST /store-personal-info                                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          NovioScoreService                                   │
│                                                                             │
│  - getScreen()              - getPlans()           - purchasePlan()         │
│  - getNovioScoreDetails()   - getNovioScoreNtcDetails()                     │
│  - getNovioScoreDriverDetails()   - generateVideo()                         │
│  - generatePdfReport()      - getPdfStatus()       - storePersonalInfo()    │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
              ┌───────────────────────┼───────────────────────┐
              ▼                       ▼                       ▼
┌─────────────────────────┐ ┌─────────────────────┐ ┌─────────────────────────┐
│  NovioScoreHelperService│ │ NovioScoreTransaction│ │   NovioScoreApiService  │
│                         │ │      Service         │ │   (External API)        │
│  - Driver calculations  │ │                     │ │                         │
│  - Remark generation    │ │  - purchasePlan()   │ │  - generateVideo()      │
│  - Account details      │ │  - getStatus()      │ │  - generatePdfReport()  │
│  - PDF summary          │ │  - transactionHist  │ │  - getVideoList()       │
└─────────────────────────┘ └─────────────────────┘ └─────────────────────────┘
              │                       │
              ▼                       ▼
┌─────────────────────────┐ ┌─────────────────────────────────────────────────┐
│    BureauApiService     │ │              Airpay Payment Gateway             │
│  (Bureau Summary Data)  │ │                                                 │
└─────────────────────────┘ └─────────────────────────────────────────────────┘
```

---

## 3. Key Files & Their Responsibilities

### 3.1 Controllers

| File | Path | Purpose |
|------|------|---------|
| `NovioScoreController.ts` | `app/Controllers/Http/NovioScoreController.ts` | Handles all Novio Score API endpoints |

### 3.2 Services

| File | Path | Purpose |
|------|------|---------|
| `NovioScoreService.ts` | `app/Services/NovioScoreService.ts` | Main business logic - screen flow, details, video/PDF |
| `NovioScoreHelperService.ts` | `app/Services/NovioScoreHelperService.ts` | Helper utilities - driver calculations, remarks, transformations |
| `NovioScoreTransactionService.ts` | `app/Services/NovioScoreTransactionService.ts` | Plan purchase, payment, transaction history |
| `NovioScorePlanService.ts` | `app/Services/NovioScorePlanService.ts` | Get eligible plans based on score |
| `CustomerNovioScorePlanService.ts` | `app/Services/CustomerNovioScorePlanService.ts` | Check active plans, in-progress transactions |
| `CustomerNovioScoreHistoryService.ts` | `app/Services/CustomerNovioScoreHistoryService.ts` | Score history tracking (6-month window) |

### 3.3 Models

| File | Path | Purpose |
|------|------|---------|
| `NovioScorePlan.ts` | `app/Models/NovioScorePlan.ts` | Master plan definitions |
| `CustomerNovioScorePlan.ts` | `app/Models/CustomerNovioScorePlan.ts` | Customer's purchased plans |
| `CustomerNovioScoreHistory.ts` | `app/Models/CustomerNovioScoreHistory.ts` | Score history over time |
| `NovioScoreRequestResponseLog.ts` | `app/Models/NovioScoreRequestResponseLog.ts` | API call logs |

### 3.4 External API Libraries

| File | Path | Purpose |
|------|------|---------|
| `NovioScore/index.ts` | `app/Libraries/NovioScore/index.ts` | Main external API client |
| `GenerateVideo/` | `app/Libraries/NovioScore/GenerateVideo/` | Video generation API |
| `GeneratePdf/` | `app/Libraries/NovioScore/GeneratePdf/` | PDF generation API |
| `GetVideoStatus/` | `app/Libraries/NovioScore/GetVideoStatus/` | Video status polling |
| `GetVideoList/` | `app/Libraries/NovioScore/GetVideoList/` | Video history list |
| `GetPdfStatus/` | `app/Libraries/NovioScore/GetPdfStatus/` | PDF status polling |

### 3.5 Types & Constants

| File | Path | Purpose |
|------|------|---------|
| `contracts/enums/NovioScore.ts` | Enums | Plan types, statuses, driver enums, remarks |
| `contracts/constants/NovioScore.ts` | Constants | Display mappings, tips, banners, bank icons |
| `contracts/types/NovioScore.ts` | Types | Response types, bureau summary types |

### 3.6 Validators

| File | Path | Purpose |
|------|------|---------|
| `PurchaseNovioScorePlanRequestValidator.ts` | Validators | Validate plan purchase request |
| `NovioScoreTransactionStatusRequestValidator.ts` | Validators | Validate transaction status request |
| `GetNovioScoreDriverRequestValidator.ts` | Validators | Validate driver details request |
| `NovioScoreTransactionHistoryRequestValidator.ts` | Validators | Validate history request |
| `NovioScorePersonalInfoRequestValidator.ts` | Validators | Validate personal info capture |

---

## 4. Database Schema

### 4.1 Master Plans Table: `tbl_novio_score_plans`

| Column | Type | Description |
|--------|------|-------------|
| `id` | VARCHAR | Plan ID (string) |
| `type` | VARCHAR | BASIC, PORTFOLIO, PREMIUM |
| `name` | VARCHAR | Display name |
| `description` | VARCHAR | Plan description |
| `rate` | DECIMAL | Original price |
| `discounted_rate` | DECIMAL | Actual price (if 0, plan is free) |
| `validity` | INTEGER | Plan validity in days |
| `min_score` | INTEGER | Minimum score for eligibility |
| `max_score` | INTEGER | Maximum score for eligibility |
| `eligible_for_ntc` | BOOLEAN | Available for New-to-Credit users |
| `eligible_for_card_issued_customer` | BOOLEAN | Available for card-issued customers |
| `includes_video_report` | BOOLEAN | Video report included |
| `includes_pdf_report` | BOOLEAN | PDF report included |
| `is_popular` | BOOLEAN | Show "Popular" badge |
| `is_pre_selected` | BOOLEAN | Pre-select this plan |
| `is_active` | BOOLEAN | Plan available for purchase |
| `is_limited_time_offer` | BOOLEAN | Show limited time badge |
| `cta_text` | VARCHAR | Call-to-action button text |

### 4.2 Customer Plans Table: `tbl_customer_novio_score_plans`

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Primary key |
| `customer_id` | INTEGER | Customer reference |
| `plan_type` | VARCHAR | BASIC, PORTFOLIO, PREMIUM |
| `status` | VARCHAR | ACTIVE, EXPIRED, IN_PROGRESS, FAILED, REFUNDED |
| `amount` | DECIMAL | Paid amount |
| `start_date` | TIMESTAMP | Plan activation date |
| `end_date` | TIMESTAMP | Plan expiry date |
| `airpay_transaction_id` | INTEGER | Payment transaction reference |
| `invoice_number` | INTEGER | Sequential invoice number |
| `document_id` | INTEGER | Invoice document reference |
| `remark` | VARCHAR | Failure reason if applicable |
| `meta` | JSONB | Plan details snapshot |

### 4.3 Score History Table: `tbl_customer_novio_score_histories`

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Primary key |
| `customer_id` | INTEGER | Customer reference |
| `score_history` | JSONB | Array of monthly scores |
| `target` | JSONB | 6-month target score |
| `is_active` | BOOLEAN | Current active history window |
| `is_achieved` | BOOLEAN | Target achieved flag |

**Score History JSONB Structure:**
```json
{
  "data": [
    { "month": 3, "year": 2026, "score": 720, "order": 1, "isCurrent": false },
    { "month": 4, "year": 2026, "score": 735, "order": 2, "isCurrent": true }
  ]
}
```

---

## 5. API Endpoints Reference

### Base URL: `/customer/v1/novio-score` or `/customer/v2/novio-score`

| Method | Endpoint | Purpose | Auth Required |
|--------|----------|---------|---------------|
| GET | `/get-screen` | Determine which screen to show | Yes |
| GET | `/plans` | Get available plans for purchase | Yes |
| POST | `/plan/purchase` | Initiate plan purchase | Yes |
| GET | `/transaction-status/:orderId` | Check payment status | Yes |
| GET | `/details` | Get full credit score details (Bureau users) | Yes |
| GET | `/ntc-details` | Get details for New-to-Credit users | Yes |
| GET | `/driver-details/:creditScoreDriver` | Get specific driver details | Yes |
| GET | `/transaction-history` | Get purchase history | Yes |
| POST | `/generate-video` | Generate video report | Yes |
| GET | `/get-status` | Get video generation status | Yes |
| GET | `/video-list` | Get video history list | Yes |
| POST | `/generate-pdf-report` | Generate PDF report | Yes |
| GET | `/get-pdf-status` | Get PDF generation status | Yes |
| GET | `/invoice/:customerNovioScorePlanId` | Download plan invoice | Yes |
| POST | `/store-personal-info` | Store PAN/DOB for bureau fetch | Yes |

---

## 6. Screen Flow Logic

### 6.1 Get Screen Logic

**Endpoint:** `GET /get-screen`  
**Service Method:** `NovioScoreService.getScreen()`

**Decision Flow:**

```
┌─────────────────────────────────────────┐
│           GET /get-screen               │
└─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│   Check if customer has bureau report   │
│   (from BureauApiService.getBureauSummary)│
└─────────────────────────────────────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
┌───────────────┐       ┌───────────────┐
│  Has Bureau   │       │  NTC (No      │
│  Report       │       │  Credit Hist) │
└───────────────┘       └───────────────┘
        │                       │
        ▼                       ▼
┌───────────────┐       ┌───────────────┐
│ Has Active    │       │ Return:       │
│ Plan?         │       │ NTC_SCREEN    │
└───────────────┘       └───────────────┘
        │
    ┌───┴───┐
    ▼       ▼
  Yes       No
    │       │
    ▼       ▼
┌──────────┐ ┌──────────────────┐
│ Return:  │ │ Return:          │
│ DETAIL   │ │ PLAN_PURCHASE    │
│ SCREEN   │ │ SCREEN           │
└──────────┘ └──────────────────┘
```

**Response also includes:** `shouldCapturePersonalInfo` - true if PAN/DOB missing

### 6.2 Screen Enums

| Screen Enum | When Shown |
|-------------|------------|
| `CREDIT_SCORE_DETAIL_SCREEN` | Bureau user with active plan |
| `CREDIT_SCORE_PLAN_PURCHASE_SCREEN` | Bureau user without active plan |
| `CREDIT_SCORE_NTC_SCREEN` | New-to-Credit user |

---

## 7. Plan Purchase Flow

### 7.1 Get Plans

**Endpoint:** `GET /plans`  
**Service Method:** `NovioScoreService.getPlans()`

**Logic:**
1. Fetch bureau summary for customer
2. Get score and rating
3. Check if customer is card-issued (for plan filtering)
4. Query eligible plans from `tbl_novio_score_plans` based on:
   - Score range (min_score ≤ customer_score ≤ max_score)
   - Card-issued status
   - NTC status
5. Return score card details + available plans + expert banners

### 7.2 Purchase Plan

**Endpoint:** `POST /plan/purchase`  
**Request Body:** `{ planId: string }`  
**Service Method:** `NovioScoreService.purchasePlan()`

**Flow:**

```
┌─────────────────────────────────────────┐
│        POST /plan/purchase              │
└─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│   Validate: Plan exists                 │
│   Validate: No active plan              │
│   Validate: No in-progress transaction  │
└─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│   Is plan FREE (discountedRate = 0)?    │
└─────────────────────────────────────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
      Yes                       No
        │                       │
        ▼                       ▼
┌───────────────┐       ┌───────────────────────┐
│ Assign Free   │       │ Initiate Airpay       │
│ Plan Directly │       │ Transaction           │
└───────────────┘       └───────────────────────┘
        │                       │
        ▼                       ▼
┌───────────────┐       ┌───────────────────────┐
│ Return:       │       │ Create CustomerPlan   │
│ isPlanAssigned│       │ with IN_PROGRESS      │
│ = true        │       │ status                │
└───────────────┘       └───────────────────────┘
                                │
                                ▼
                        ┌───────────────────────┐
                        │ Return:               │
                        │ initiateTransaction   │
                        │ = true + Airpay data  │
                        └───────────────────────┘
```

### 7.3 Transaction Status

**Endpoint:** `GET /transaction-status/:orderId`  
**Service Method:** `NovioScoreTransactionService.getTransactionStatus()`

**Logic:**
1. Find Airpay transaction by orderId
2. Record redirected date (for timeout tracking)
3. Call `AirpayService.checkAirpayStatus()` to poll payment status
4. Return payment status + assignment status

### 7.4 Plan Assignment After Payment Success

**Method:** `NovioScoreService.handleNovioScorePlanAssignment()`

When payment succeeds:
1. Calculate start date (now) and end date (start + validity days)
2. Update plan status to ACTIVE
3. Set customer meta `isNovioScoreUser: true`
4. Generate invoice
5. Emit CleverTap/MixPanel events for plan purchase success

---

## 8. Credit Score Details Display

### 8.1 Bureau Users (Has Credit History)

**Endpoint:** `GET /details`  
**Service Method:** `NovioScoreService.getNovioScoreDetails()`

**Returns:**
- `creditScoreDetails` - Score card with score, rating, color, last update date
- `creditScoreDrivers` - 5 factors (see Section 9)
- `accountDetails` - List of all credit accounts
- `novioScoreVideoDetails` - Video if available
- `canDownloadPdfReport` - Based on plan
- `pdfReportDetails` - PDF if available
- `footerBanner`, `reportIssueUrl`

### 8.2 NTC Users (New to Credit)

**Endpoint:** `GET /ntc-details`  
**Service Method:** `NovioScoreService.getNovioScoreNtcDetails()`

**Returns:**
- `scoreCardDetails` - NTC-specific display (no score)
- `creditScorePlanDetails` - NTC-eligible plan for purchase
- `novioScoreVideoDetails` - Video if plan purchased
- `footerBanner`

---

## 9. Credit Score Drivers (5 Factors)

### 9.1 Overview

The 5 credit score drivers are calculated in `NovioScoreHelperService`:

| Driver | Weight Indicator | What It Measures |
|--------|------------------|------------------|
| Payment History | Highest | On-time EMI payments |
| Credit Usage | High | Credit card utilization % |
| Credit Mix | Medium | Ratio of secured vs unsecured accounts |
| Credit Age | Medium | Age of oldest account |
| Credit Enquiries | Low | Inquiries in last 6 months |

### 9.2 Driver Details Endpoint

**Endpoint:** `GET /driver-details/:creditScoreDriver`  
**Path Param:** `PAYMENT_HISTORY`, `CREDIT_USAGE`, `CREDIT_MIX`, `CREDIT_AGE`, `CREDIT_ENQUIRIES`

### 9.3 Remark Calculation Logic

Each driver returns a remark: `EXCELLENT`, `GOOD`, `FAIR`, or `NEEDS_HELP`

#### Payment History Remark

**Method:** `getDelayedPaymentDetails()`

| Condition | Remark |
|-----------|--------|
| 0 late payments in 3 years | EXCELLENT |
| 0 late in 1 year, <2 in 3 years | GOOD |
| 1 late in 1 year OR ≥2 in 3 years | FAIR |
| >1 late in 1 year | NEEDS_HELP |

#### Credit Usage (Utilization) Remark

**Method:** `getCreditUtilizationRemark()`

| Utilization | Remark |
|-------------|--------|
| <10% | EXCELLENT |
| 10-30% | GOOD |
| 30-40% | FAIR |
| >40% | NEEDS_HELP |

#### Credit Mix Remark

**Method:** `getCreditMixRemark()`

| Secured Accounts | Unsecured Accounts | Remark |
|------------------|-------------------|--------|
| 1-3 | 1-4 | EXCELLENT |
| 1-2 | 5-6 | GOOD |
| 0 | 0-10 | NEEDS_HELP |
| 0 or >3 | 7-10 | FAIR |
| Other | Other | FAIR |

#### Credit Age Remark

**Method:** `getCreditAgeRemark()`

| Age (months) | Remark |
|--------------|--------|
| <13 months | NEEDS_HELP |
| 13-36 months | FAIR |
| 37-60 months | GOOD |
| >60 months | EXCELLENT |

#### Credit Enquiries Remark

**Method:** `getCreditEnquiryRemark()`

| 6-Month Enquiries | Additional Condition | Remark |
|-------------------|---------------------|--------|
| ≤3 | New account in last 6 months | EXCELLENT |
| ≤3 | No new account | GOOD |
| 4-6 | - | FAIR |
| >6 | - | NEEDS_HELP |

### 9.4 Driver Response Structure

Each driver detail response includes:
- `headerBanner` - Visual header image
- `tag` - The remark text
- `tagAction` - CTA button details
- `tips` - Array of improvement tip images
- `accountDetails` - Relevant accounts for this driver
- Various metrics specific to the driver

---

## 10. Video Generation

### 10.1 Generate Video

**Endpoint:** `POST /generate-video`  
**Request Body:** `{ language?: NovioScoreLanguageEnum }` (defaults to ENGLISH)

**Flow:**
1. Validate customer has active plan with video feature
2. Fetch bureau summary
3. Generate `videoBureauSummary` using `generateVideoBureauSummary()`
4. Call external API `NovioScoreApiService.generateVideo()`
5. Return status: `SUCCESS`, `IN_PROGRESS`, or `FAILED`

**Video Bureau Summary includes:**
- Score, rating, color
- All 5 driver values with colors
- Account details
- Tips banners

### 10.2 Get Video Status

**Endpoint:** `GET /get-status`

Returns current video generation status and URL if ready.

### 10.3 Get Video List

**Endpoint:** `GET /video-list`

Returns history of all generated videos with thumbnails.

### 10.4 Video History Check

**Method:** `checkVideoHistory()`

- `hasLatestVideo`: True if video was generated within last month
- `showVideoHistory`: True if any valid video exists

---

## 11. PDF Report Generation

### 11.1 Generate PDF

**Endpoint:** `POST /generate-pdf-report`  
**Service Method:** `NovioScoreService.generatePdfReport()`

**Flow:**
1. Validate customer has active plan with PDF feature
2. Fetch bureau summary
3. Generate `pdfBureauSummary` using `NovioScoreHelperService.generatePdfBureauSummary()`
4. Call external API `NovioScoreApiService.generatePdfReport()`
5. Update customer flag `isBureauReportPdfGenerated`
6. Return status and URL

**PDF Bureau Summary includes:**
- Bureau score details
- All 5 credit factors
- Primary account summary
- Categorized account lists
- Personal info variations (PAN, DOB, addresses)
- Score factors
- Credit enquiry details

### 11.2 Get PDF Status

**Endpoint:** `GET /get-pdf-status`

Polls for PDF generation completion.

### 11.3 Regeneration Logic

PDF is regenerated when `isBureauReportPdfGenerated` is false on customer record. This flag is set to false when bureau report is refreshed.

---

## 12. Invoice Generation

### 12.1 Get Invoice

**Endpoint:** `GET /invoice/:customerNovioScorePlanId`  
**Service Method:** `NovioScoreService.getNovioScoreInvoice()`

**Flow:**
1. If invoice exists (document_id set), fetch from S3
2. If not exists, generate new invoice:
   - Get/increment invoice number
   - Calculate taxes (CGST, SGST, taxable value)
   - Generate PDF using `CustomerService.generateInvoice()`
   - Upload to S3
   - Save document reference

**Invoice includes:**
- Invoice serial number (format: `CRED/NS/{year}/{month}/{number}`)
- Customer details
- Plan details
- Amount breakdown (rate, CGST, SGST, total)
- SAC number
- Order ID

### 12.2 S3 Storage Path

`{bucket}/invoices/novio-score/{customerCode}/{filename}.pdf`

---

## 13. Score History & Progress Tracking

### 13.1 Score History Service

**File:** `CustomerNovioScoreHistoryService.ts`

**Method:** `createOrUpdateCustomerNovioScoreHistory()`

### 13.2 History Logic

- Maintains a **6-month sliding window** of scores
- Each entry: `{ month, year, score, order, isCurrent }`
- Target is set 6 months ahead with target score

### 13.3 Update Rules

| Scenario | Action |
|----------|--------|
| No history exists | Create new with initial entry + 6-month target |
| Fetch date > target date | Mark achieved, create new history window |
| Fetch date within window | Update existing entry or append new |
| Same month exists | Update that month's score |

### 13.4 Target Score Calculation

**Mapping:** `BureauScoreTargetMapping(score)`

Based on current score, sets a realistic target for 6 months ahead (defined in constants).

---

## 14. Personal Info Capture

### 14.1 Store Personal Info

**Endpoint:** `POST /store-personal-info`  
**Request Body:** `{ fullName, pan, birthDate }`  
**Service Method:** `NovioScoreService.storePersonalInfo()`

**Flow:**
1. Validate PAN using Signzy
2. Update customer record with name, PAN, DOB
3. Check if bureau refresh is needed
4. Emit `customer:fetch_bureau_report` event if NTC or refresh eligible

**Used When:**
- Customer hasn't provided PAN/DOB yet
- Required before bureau fetch can succeed

---

## 15. Transaction History

### 15.1 Get Transaction History

**Endpoint:** `GET /transaction-history`  
**Query Params:** `page`, `limit`, `status` (optional filter)

**Service Method:** `NovioScoreTransactionService.getNovioScoreTransactionHistory()`

**Status Filters:**
- `SUCCESS` - Active or Expired plans
- `FAILED` - Failed purchases
- `IN_PROGRESS` - Pending payments
- `REFUND` - Refunded or refund-initiated

**Returns:** Paginated list with plan name, amount, dates, status

---

## 16. Integration with Bureau Module

### 16.1 Data Flow

```
Bureau Module                    Novio Score Module
─────────────────────────────────────────────────────────
                                          
tbl_bureau_reports ──────────► BureauApiService.getBureauSummary()
                                          │
                                          ▼
                               NovioScoreService reads summary
                                          │
                                          ▼
                               Transforms for display/video/PDF
```

### 16.2 Key Integration Points

| Novio Score Method | Bureau Dependency |
|--------------------|-------------------|
| `getScreen()` | Checks bureau report type (BUREAU/NTC) |
| `getPlans()` | Gets score for plan eligibility |
| `getNovioScoreDetails()` | Full bureau summary for display |
| `getNovioScoreDriverDetails()` | Bureau summary for driver calculations |
| `generateVideo()` | Bureau summary for video data |
| `generatePdfReport()` | Bureau summary for PDF data |
| `storePersonalInfo()` | Triggers bureau refresh |

### 16.3 When Bureau Refresh Affects Novio Score

- New bureau fetch → `isBureauReportPdfGenerated` set to false → PDF regenerated on next request
- Score change → New history entry created
- Bureau type change (NTC→BUREAU) → Screen flow changes

---

## 17. Event Tracking

### 17.1 CleverTap Events

| Event | When Emitted |
|-------|--------------|
| `ns_plan_purchase_success` | Plan activated successfully |
| `ns_payment_success` | Payment completed |
| `ns_payment_failed` | Payment failed/cancelled |

### 17.2 MixPanel Events

Same events as CleverTap with `MP_` prefix.

### 17.3 Event Payload

```json
{
  "customerId": 12345,
  "creditScore": 720,
  "planType": "PREMIUM",
  "amount": 199,
  "newPlan": "PREMIUM",
  "oldPlan": "BASIC"
}
```

---

## 18. Common Modifications Guide

### 18.1 Adding a New Plan

1. Insert record in `tbl_novio_score_plans` with all fields
2. No code changes needed - plans are fetched dynamically

### 18.2 Changing Driver Calculation Logic

1. Modify relevant method in `NovioScoreHelperService`:
   - `getDelayedPaymentDetails()` for Payment History
   - `getCreditUtilizationRemark()` for Credit Usage
   - `getCreditMixRemark()` for Credit Mix
   - `getCreditAgeRemark()` for Credit Age
   - `getCreditEnquiryRemark()` for Credit Enquiries

### 18.3 Adding New Driver Tips

1. Update constants in `contracts/constants/NovioScore.ts`:
   - `PaymentHistoryTips`, `CreditUtilizationTips`, etc.

### 18.4 Changing Score History Window

1. Modify `Utils.MAX_NOVIO_SCORE_HISTORY_MONTH` constant (currently 6)

### 18.5 Adding New Screen

1. Add to `CustomerScreenEnum` in `contracts/enums/Customer.ts`
2. Update `getScreen()` logic in `NovioScoreService`

### 18.6 Modifying Video/PDF Content

1. Update `generateVideoBureauSummary()` for video
2. Update `generatePdfBureauSummary()` for PDF
3. These are in `NovioScoreService` and `NovioScoreHelperService`

---

## 19. Troubleshooting Guide

### 19.1 Plan Purchase Issues

**Check:**
1. `tbl_customer_novio_score_plans` for existing active/in-progress plans
2. `tbl_airpay_transactions` for payment status
3. Airpay webhook logs

### 19.2 Video Not Generating

**Check:**
1. Customer has active plan with `includesVideoReport: true`
2. Bureau summary exists (`BureauApiService.getBureauSummary()`)
3. `tbl_novio_score_request_response_logs` for API errors

### 19.3 PDF Not Generating

**Check:**
1. Customer has active plan with `includesPdfReport: true`
2. `isBureauReportPdfGenerated` flag on customer
3. `tbl_novio_score_request_response_logs` for API errors

### 19.4 Wrong Screen Showing

**Check:**
1. Bureau report type: `SELECT type FROM tbl_bureau_reports WHERE customer_id = ?`
2. Active plan: `SELECT * FROM tbl_customer_novio_score_plans WHERE customer_id = ? AND status = 'ACTIVE' AND end_date > NOW()`

### 19.5 Useful Debug Queries

```sql
-- Customer's Novio Score plans
SELECT * FROM tbl_customer_novio_score_plans 
WHERE customer_id = ? 
ORDER BY created_at DESC;

-- Active plan check
SELECT * FROM tbl_customer_novio_score_plans 
WHERE customer_id = ? 
  AND status = 'ACTIVE' 
  AND end_date > NOW();

-- API call logs
SELECT * FROM tbl_novio_score_request_response_logs 
WHERE customer_id = ? 
ORDER BY created_at DESC 
LIMIT 20;

-- Score history
SELECT * FROM tbl_customer_novio_score_histories 
WHERE customer_id = ? 
  AND is_active = true;

-- Plan purchase stats
SELECT 
  plan_type,
  status,
  COUNT(*) 
FROM tbl_customer_novio_score_plans 
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY plan_type, status;
```

---

## Quick Reference

### API Endpoints Summary

| Endpoint | Service Method | Purpose |
|----------|----------------|---------|
| GET /get-screen | getScreen() | Determine screen |
| GET /plans | getPlans() | Get purchasable plans |
| POST /plan/purchase | purchasePlan() | Initiate purchase |
| GET /transaction-status/:id | getTransactionStatus() | Check payment |
| GET /details | getNovioScoreDetails() | Full score details |
| GET /ntc-details | getNovioScoreNtcDetails() | NTC user details |
| GET /driver-details/:driver | getNovioScoreDriverDetails() | Factor details |
| GET /transaction-history | getNovioScoreTransactionHistory() | Purchase history |
| POST /generate-video | generateVideo() | Create video |
| GET /get-status | getVideoStatus() | Video status |
| GET /video-list | getVideoList() | Video history |
| POST /generate-pdf-report | generatePdfReport() | Create PDF |
| GET /get-pdf-status | getPdfStatus() | PDF status |
| GET /invoice/:id | getNovioScoreInvoice() | Download invoice |
| POST /store-personal-info | storePersonalInfo() | Save PAN/DOB |

### Plan Types

| Type | Typical Features |
|------|------------------|
| BASIC | Score view only, no video/PDF |
| PORTFOLIO | Score + Video |
| PREMIUM | Score + Video + PDF |

### Key Service Files

| Service | Main Responsibility |
|---------|---------------------|
| NovioScoreService | Business logic, orchestration |
| NovioScoreHelperService | Calculations, transformations |
| NovioScoreTransactionService | Payments, history |
| NovioScorePlanService | Plan eligibility |
| CustomerNovioScorePlanService | Active plan checks |
| CustomerNovioScoreHistoryService | Score tracking |

---

**Document End**

*For Bureau Report fetching and storage, refer to the Bureau KT Document.*
