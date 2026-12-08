# Bureau Module - Knowledge Transfer (KT) Document

## Customer API - Bureau Fetch & Update Implementation

**Version:** 1.0  
**Last Updated:** March 13, 2026  
**Author:** Mrinal Singh  
**Scope:** Bureau Report Fetching, Updating, Refresh Logic & Queue Processing

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Key Files & Their Responsibilities](#3-key-files--their-responsibilities)
4. [Database Schema](#4-database-schema)
5. [Bureau Report Fetching Flow](#5-bureau-report-fetching-flow)
6. [Bureau Report Refresh Logic](#6-bureau-report-refresh-logic)
7. [Queue Processing (BureauReportQueue)](#7-queue-processing-bureaureportqueue)
8. [Callback Endpoint](#8-callback-endpoint)
9. [CLI Commands](#9-cli-commands)
10. [Configuration & Constants](#10-configuration--constants)
11. [Error Handling & Retry Logic](#11-error-handling--retry-logic)
12. [Common Modifications Guide](#12-common-modifications-guide)
13. [Troubleshooting Guide](#13-troubleshooting-guide)

---

## 1. Overview

The Bureau module is responsible for **fetching and updating** credit bureau reports for customers. It integrates with an external bureau service (primarily CRIF) to fetch credit reports and stores them in the database.

### Core Responsibilities:
- ✅ Fetch bureau reports from external bureau service
- ✅ Store and update bureau reports in the database
- ✅ Refresh bureau reports (auto-refresh via cron & background refresh)
- ✅ Handle callbacks from bureau service
- ✅ Queue-based async processing

### Out of Scope (Handled by Novio Score Module):
- ❌ PDF report generation
- ❌ Bureau data display to frontend
- ❌ Credit score UI/UX
- ❌ Credit factor calculations for display

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         TRIGGER POINTS                                       │
│  - Customer Registration                                                     │
│  - Customer Login (refresh check)                                           │
│  - Cron Job (auto-refresh)                                                  │
│  - Bureau Service Callback                                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┴─────────────────┐
                    ▼                                   ▼
┌───────────────────────────────────┐    ┌─────────────────────────────────────┐
│     EVENT BASED TRIGGER           │    │      CALLBACK ENDPOINT              │
│  Event: customer:fetch_bureau     │    │  POST /bureau/v1/update             │
│  Listener: CustomerListener       │    │  Controller: BureauController       │
└───────────────────────────────────┘    └─────────────────────────────────────┘
                    │                                   │
                    ▼                                   │
┌───────────────────────────────────┐                   │
│     BUREAU REPORT QUEUE           │                   │
│  - Creates queue log entry        │                   │
│  - Sends to Kafka                 │                   │
│  - Processes async                │                   │
└───────────────────────────────────┘                   │
                    │                                   │
                    ▼                                   │
┌───────────────────────────────────┐                   │
│     BUREAU SERVICE                │◄──────────────────┘
│  - fetchBureauReport()            │
│  - storeOrUpdateBureauReport()    │
└───────────────────────────────────┘
                    │
                    ▼
┌───────────────────────────────────┐
│     BUREAU API SERVICE            │
│  HTTP call to bureau-service      │
│  Endpoint: v1/get-report          │
└───────────────────────────────────┘
                    │
                    ▼
┌───────────────────────────────────┐
│     DATABASE                      │
│  Table: tbl_bureau_reports        │
└───────────────────────────────────┘
```

---

## 3. Key Files & Their Responsibilities

### 3.1 Core Services

| File | Path | Responsibility |
|------|------|----------------|
| `BureauService.ts` | `app/Services/BureauService.ts` | Main service - fetch bureau from API, store/update in DB |
| `BureauReportService.ts` | `app/Services/BureauReportService.ts` | Utility functions - refresh eligibility checks, get by customer |

### 3.2 Queue & Controller

| File | Path | Responsibility |
|------|------|----------------|
| `BureauReportQueue.ts` | `app/Queues/BureauReportQueue.ts` | Kafka queue for async bureau report fetching |
| `BureauController.ts` | `app/Controllers/Http/BureauController.ts` | Callback handler from bureau service |

### 3.3 Libraries

| File | Path | Responsibility |
|------|------|----------------|
| `BureauApiService/index.ts` | `app/Libraries/BureauApiService/index.ts` | External bureau service API client |
| `FetchReport/index.ts` | `app/Libraries/BureauApiService/FetchReport/index.ts` | Fetch report API implementation |

### 3.4 Models

| File | Path | Responsibility |
|------|------|----------------|
| `BureauReport.ts` | `app/Models/BureauReport.ts` | Bureau report data model |
| `BureauReportQueueLog.ts` | `app/Models/BureauReportQueueLog.ts` | Queue processing logs |

### 3.5 Commands

| File | Path | Responsibility |
|------|------|----------------|
| `RefreshBureauReport.ts` | `commands/RefreshBureauReport.ts` | Cron job for auto-refresh |
| `BureauReportRetry.ts` | `commands/BureauReportRetry.ts` | Retry failed fetches |

### 3.6 Events & Listeners

| File | Path | Responsibility |
|------|------|----------------|
| `start/events/customer.ts` | Event definition | Defines `customer:fetch_bureau_report` event |
| `CustomerListener.ts` | `app/Listeners/CustomerListener.ts` | Handles the fetch bureau event |

### 3.7 Types & Constants

| File | Path |
|------|------|
| `contracts/types/Bureau.ts` | Type definitions for bureau data |
| `contracts/enums/Bureau.ts` | Enums (BureauRatingEnum, BureauReportTypeEnum, etc.) |
| `contracts/constants/bureau.ts` | Refresh interval constants |

---

## 4. Database Schema

### 4.1 Main Table: `tbl_bureau_reports`

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Primary key |
| `customer_id` | INTEGER | Foreign key to customers |
| `report` | JSONB | Full bureau report data from external service |
| `type` | VARCHAR | `BUREAU` (has credit history) or `NTC` (New to Credit) |
| `fetch_date` | TIMESTAMP | When report was originally fetched (6-month tracking) |
| `refresh_date` | TIMESTAMP | Last refresh timestamp (30-day rule) |
| `is_crif` | BOOLEAN | Provider flag (true if from CRIF) |
| `consent` | BOOLEAN | User consent flag |
| `meta` | JSONB | Additional metadata |

### 4.2 Queue Log Table: `tbl_bureau_report_queue_logs`

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Primary key |
| `customer_id` | INTEGER | Customer reference |
| `is_refresh` | BOOLEAN | Whether this is a refresh request |
| `processed` | BOOLEAN | Processing status |
| `error` | BOOLEAN | Error flag |
| `error_details` | TEXT | Error message if failed |
| `retry_count` | INTEGER | Number of retry attempts |

---

## 5. Bureau Report Fetching Flow

### 5.1 Trigger Points

Bureau fetch can be triggered from:
1. **Customer Registration** - Initial fetch after signup
2. **Customer Login** - Background refresh check
3. **Cron Job** - Auto-refresh for active Novio plan users
4. **Bureau Service Callback** - External service pushing updates

### 5.2 Flow Steps

1. **Event Emission** → Various services emit `customer:fetch_bureau_report` event
2. **Listener Handling** → `CustomerListener.handleFetchBureauReport()` receives the event
3. **Queue Send** → Creates log entry in `tbl_bureau_report_queue_logs` and sends to Kafka
4. **Queue Process** → Kafka consumer picks up and processes:
   - Checks for duplicate processing (10-min window)
   - Loads customer data
   - Calls `BureauService.fetchBureauReport()`
5. **API Call** → `BureauApiService.fetchReport()` makes HTTP call to external bureau service
6. **Store/Update** → `BureauService.storeOrUpdateBureauReport()` saves to database
7. **Post Processing** → Updates customer meta, emits tracking events

### 5.3 Key Methods

| Method | Location | Purpose |
|--------|----------|---------|
| `fetchBureauReport()` | BureauService | Builds payload and calls external API |
| `storeOrUpdateBureauReport()` | BureauService | Creates or updates bureau record |
| `send()` | BureauReportQueue | Adds to Kafka queue |
| `process()` | BureauReportQueue | Processes queue message |

### 5.4 API Request Payload

The external bureau API expects:
- `mobile` - Customer mobile number (required)
- `firstName`, `lastName` - Customer name
- `pan` - PAN card number (optional)
- `birthDate` - DOB in 'dd-MM-yyyy' format
- `interval` - Fetch interval (6 months)
- `apiVersion` - V1 or V2
- `consent` - Always true

### 5.5 API Response

Returns:
- `type` - BUREAU or NTC
- `report` - Full report data (JSONB)
- `fetchDate` - Timestamp
- `bureauRating` - Calculated rating
- `provider` - CRIF, etc.

---

## 6. Bureau Report Refresh Logic

### 6.1 Two Types of Refresh Checks

| Type | Method | Used For |
|------|--------|----------|
| Manual Refresh | `checkRefreshReportEligibility()` | UI-triggered refresh |
| Background Refresh | `shouldRefreshBureauReport()` | Login/Cron triggered |

### 6.2 Manual Refresh (30-Day Rule)

**Location:** `BureauReportService.checkRefreshReportEligibility()`

**Logic:**
- Calculate days since last `refresh_date`
- If ≤ 30 days → **Block refresh**
- If > 30 days → **Allow refresh**

### 6.3 Background/Auto Refresh Logic

**Location:** `BureauReportService.shouldRefreshBureauReport()`

**Decision Matrix:**

| Condition | Result |
|-----------|--------|
| No bureau report exists | ✅ ALLOW (initial fetch) |
| Type=BUREAU but report is null | ✅ ALLOW (previous fetch failed) |
| refresh_date within last month | ❌ BLOCK |
| refresh_date > 1 month AND no recent Novio plan | ✅ ALLOW |
| refresh_date > 1 month AND recent Novio plan (started < 1 month ago) | ❌ BLOCK |

**Reasoning for Plan Check:** If user purchased Novio plan recently, they already got fresh data at that time, so no need for auto-refresh.

### 6.4 Where Refresh is Triggered

- **During Login:** `CustomerAuthService.getRedirectionScreen()` calls `shouldRefreshBureauReport()` and emits event if eligible
- **Via Cron:** `RefreshBureauReport` command finds eligible customers and queues refresh

---

## 7. Queue Processing (BureauReportQueue)

### 7.1 Overview

- **Type:** Kafka Queue (extends BaseKafkaQueue)
- **Purpose:** Async processing to avoid blocking user flows
- **File:** `app/Queues/BureauReportQueue.ts`

### 7.2 Entry Points

| Method | Purpose |
|--------|---------|
| `send({ customerId, isRefresh })` | Queue new fetch request |
| `retry({ bureauReportLogId })` | Retry failed request |

### 7.3 Process Flow

1. **Fetch queue log entry** from database
2. **Duplicate check** - Skip if another fetch is in progress for same customer (10-min window)
3. **Load customer** with required relations (SBM, Yes Bank, DCB lead details)
4. **Fetch bureau report** via BureauService
5. **Handle refresh events** - Calculate score change, emit to CleverTap/MixPanel
6. **Store/Update** bureau report in database
7. **Update customer meta** with bureau info (score, rating, provider)
8. **Mark queue log as processed**

### 7.4 Duplicate Prevention

The queue checks if another fetch is already in progress for the same customer within the last 10 minutes. If found, it marks current request as processed with a remark and skips.

### 7.5 Post-Processing Updates

After successful fetch:
- Updates `customer.meta` with `bureauScore`, `bureauRating`, `bureauProvider`
- Sets `isBureauPullSuccessful: true`
- Sets `isEligibleForSbmNovio: true`
- Creates/updates Novio Score History entry

---

## 8. Callback Endpoint

### 8.1 Endpoint Details

| Property | Value |
|----------|-------|
| URL | `POST /bureau/v1/update` |
| Controller | `BureauController.handleBureauReportFromCallback` |
| Middleware | `bureauServiceAuth` |
| Route File | `start/routes/bureau-service/v1.ts` |

### 8.2 Purpose

Receives bureau report updates pushed from the external bureau service. This is an alternative to pulling data - the bureau service can push updates when available.

### 8.3 Handler Flow

1. Validates request using `UpdateBureauReportRequestValidator`
2. Finds customer by mobile number
3. Calls `BureauService.storeOrUpdateBureauReport()` to save data
4. Returns `{ success: true }` or `{ success: false, message: error }`

### 8.4 Request Payload

| Field | Type | Description |
|-------|------|-------------|
| `mobile` | number | Customer mobile number |
| `type` | string | BUREAU or NTC |
| `fetchDate` | DateTime | When report was fetched |
| `report` | object | Full bureau report data |
| `bureauProvider` | string | CRIF, etc. |

---

## 9. CLI Commands

### 9.1 Auto-Refresh Command

| Property | Value |
|----------|-------|
| Command | `node ace bureau:report-refresh` |
| File | `commands/RefreshBureauReport.ts` |
| Purpose | Auto-refresh bureau reports older than 30 days |

**What it does:**
1. Finds customers with active Novio plans who need refresh:
   - Case 1: Existing bureau report with `refresh_date` > 30 days old
   - Case 2: No bureau report exists
2. Uses keyset pagination (efficient for large datasets)
3. Queues each customer for bureau refresh
4. Processes in batches of 1000

**When to run:** Via cron job (typically daily)

### 9.2 Retry Command

| Property | Value |
|----------|-------|
| Command | `node ace retry:bureau-report` |
| File | `commands/BureauReportRetry.ts` |
| Flag | `--batch-size=N` (default: 1000) |

**What it does:**
1. Finds failed queue entries with `retry_count <= 5`
2. Retries each failed request
3. Increments retry count

**When to run:** Manually or via cron when failures are detected

---

## 10. Configuration & Constants

### 10.1 Key Constants

| Constant | Location | Value | Purpose |
|----------|----------|-------|---------|
| `BureauReportFetchIntervalUnit` | `contracts/constants/bureau.ts` | 1 | Refresh interval unit (months) |
| `BureauReportFetchInterval` | `contracts/types/Bureau.ts` | 6 | External API fetch interval (months) |

### 10.2 Enums

| Enum | Values | Purpose |
|------|--------|---------|
| `BureauRatingEnum` | VERY_POOR, POOR, FAIR, GOOD, EXCELLENT, NEW_TO_CREDIT | Score categories |
| `BureauReportTypeEnum` | BUREAU, NTC | Credit history status |
| `BureauReportUpdateAction` | CREATE, UPDATE | Database operation |
| `BureauApiVersionEnum` | V1, V2 | API version selection |

### 10.3 Environment Variables

| Variable | Purpose |
|----------|---------|
| `BUREAU_SERVICE_API_KEY` | API key for bureau service |
| `BUREAU_SERVICE_BASE_URL` | Bureau service URL |
| `CRIF_API_VERSION_V2_PERCENT` | Percentage of traffic to route to V2 API |

### 10.4 API Version Selection

The `getApiVersion()` method in BureauService uses a counter-based round-robin to distribute traffic between V1 and V2 based on `CRIF_API_VERSION_V2_PERCENT` environment variable.

---

## 11. Error Handling & Retry Logic

### 11.1 Queue Error Handling

When processing fails:
1. Error details are extracted from the error object
2. Queue log is updated with `error: true`, `errorAt`, `errorDetails`
3. CleverTap and MixPanel events are emitted for tracking

### 11.2 API Error Handling

`BureauApiService` stores all errors in `tbl_bureau_service_request_response_logs` with:
- Request payload
- Error details
- Monitoring metrics

### 11.3 Retry Configuration

| Parameter | Value |
|-----------|-------|
| Max Retries | 5 |
| Retry Trigger | Manual command or cron |

---

## 12. Common Modifications Guide

### 12.1 Changing Refresh Interval

**Current:** 30 days

**Files to modify:**
1. `BureauReportService.checkRefreshReportEligibility()` - Change `30` to new value
2. `BureauReportService.shouldRefreshBureauReport()` - Change `months: 1` to new duration

### 12.2 Adding New Bureau Provider

1. Add to `BureauProviderEnum` in `contracts/enums/Core.ts`
2. Update `storeOrUpdateBureauReport()` to handle new provider flag
3. Add migration if new column needed

### 12.3 Modifying API Request Payload

1. Update `FetchBureauReportRequestDataType` in `app/Libraries/BureauApiService/FetchReport/index.ts`
2. Update payload building in `BureauService.fetchBureauReport()`

### 12.4 Adding New Trigger Point

Simply emit the event from your service:
```typescript
Event.emit('customer:fetch_bureau_report', {
  customerId: customer.id,
  isRefresh: true/false,
});
```

---

## 13. Troubleshooting Guide

### 13.1 Bureau Report Not Fetching

**Check:**
1. Queue logs: `SELECT * FROM tbl_bureau_report_queue_logs WHERE customer_id = ? ORDER BY created_at DESC`
2. API logs: `SELECT * FROM tbl_bureau_service_request_response_logs WHERE customer_id = ?`
3. Customer has valid PAN and DOB

### 13.2 Refresh Not Working

**Check:**
1. `refresh_date` in `tbl_bureau_reports` - must be > 30 days old
2. Active Novio plan status in `tbl_customer_novio_score_plans`

### 13.3 Queue Processing Stuck

**Check:**
1. Unprocessed entries: `SELECT COUNT(*) FROM tbl_bureau_report_queue_logs WHERE processed = false`
2. Kafka consumer status
3. Application logs for errors

### 13.4 Useful Debug Queries

```sql
-- Failed fetches
SELECT customer_id, COUNT(*) as failures 
FROM tbl_bureau_report_queue_logs 
WHERE error = true AND retry_count <= 5 
GROUP BY customer_id;

-- Bureau report age
SELECT customer_id, refresh_date, NOW() - refresh_date as age 
FROM tbl_bureau_reports 
WHERE refresh_date < NOW() - INTERVAL '30 days';

-- Recent queue stats
SELECT DATE(created_at), 
       COUNT(*) as total,
       SUM(CASE WHEN processed AND NOT error THEN 1 ELSE 0 END) as success,
       SUM(CASE WHEN error THEN 1 ELSE 0 END) as failed
FROM tbl_bureau_report_queue_logs 
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY DATE(created_at);
```

---

## Quick Reference

| Task | File | Method/Command |
|------|------|----------------|
| Fetch bureau | `BureauService.ts` | `fetchBureauReport()` |
| Store/Update | `BureauService.ts` | `storeOrUpdateBureauReport()` |
| Check refresh eligibility | `BureauReportService.ts` | `checkRefreshReportEligibility()` |
| Background refresh check | `BureauReportService.ts` | `shouldRefreshBureauReport()` |
| Queue send | `BureauReportQueue.ts` | `send()` |
| Queue process | `BureauReportQueue.ts` | `process()` |
| Callback handler | `BureauService.ts` | `handleBureauReportFromCallback()` |
| Auto-refresh cron | Terminal | `node ace bureau:report-refresh` |
| Retry failed | Terminal | `node ace retry:bureau-report` |

---

**Document End**

*For Novio Score display, PDF generation, or UI-related features, refer to the Novio Score KT Document.*
