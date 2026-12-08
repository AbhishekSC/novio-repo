import ClickHouse from '@ioc:Adonis/Addons/ClickHouse';
import { ResultSet } from '@clickhouse/client';
import { FetchAdminReportQueryType } from 'App/Queues/AdminReportDownloadQueue';

class ReferEarnService {
  public async getReferEarnCreditCoinReport(): Promise<ResultSet<'JSONEachRow'>> {
    const resultSet = await ClickHouse.query({
      query: `WITH WITH_LATEST_UPI AS ( SELECT novio_code, argMax(vpa, created_at) AS CUSTOMER_BANK_VPA FROM db_upi.tbl_customer_upi_accounts FINAL WHERE type = 'BANK_ACCOUNT' GROUP BY novio_code ), WITH_REFERRAL_TRANSACTION AS ( SELECT id, lender_id, lender_lead_id, recipient_type, novio_coin, disbursed_date, CASE WHEN recipient_type = 'REFERRER' THEN referrer_id ELSE referee_id END AS CUSTOMER_ID FROM db_novio.tbl_referral_reward_transactions FINAL WHERE novio_coin_processed = true ), WITH_REWARD_TRANSACTION AS ( SELECT customer_id, sum(coins) AS TOTAL_NOVIO_COIN_DISBURSED, count() AS COUNT FROM db_novio.tbl_rewards_transactions FINAL WHERE source = 'Refer and Earn' GROUP BY customer_id ) SELECT concat('#', toString(WRRT.id)) AS ID, C.code AS NOVIO_ID, concat('#', toString(coalesce(WRRT.CUSTOMER_ID, WRT.customer_id))) AS CUSTOMER_ID, WRRT.recipient_type AS RECIPIENT_TYPE, UPI.CUSTOMER_BANK_VPA AS CUSTOMER_BANK_VPA, CASE WHEN WRRT.lender_id = 'YES' AND YBCD.id IS NOT NULL THEN concat('#', toString(YBCD.credilio_lead_id)) WHEN WRRT.lender_id = 'SBM' AND SCD.id IS NOT NULL THEN concat('#', toString(SCD.credilio_lead_id)) WHEN WRRT.lender_id = 'DCB' AND DCD.id IS NOT NULL THEN concat('#', toString(DCD.credilio_lead_id)) WHEN WRRT.lender_id = 'IOB' AND IOBCD.id IS NOT NULL THEN concat('#', toString(IOBCD.credilio_lead_id)) ELSE NULL END AS CREDILIO_LEAD_ID, CASE WHEN WRRT.lender_id = 'YES' AND YBCD.id IS NOT NULL THEN YBCD.status WHEN WRRT.lender_id = 'SBM' AND SCD.id IS NOT NULL THEN SCD.status WHEN WRRT.lender_id = 'DCB' AND DCD.id IS NOT NULL THEN DCD.status WHEN WRRT.lender_id = 'IOB' AND IOBCD.id IS NOT NULL THEN IOBCD.status ELSE NULL END AS CREDILIO_LEAD_STATUS, WRRT.novio_coin AS NOVIO_COIN, WRT.TOTAL_NOVIO_COIN_DISBURSED AS TOTAL_NOVIO_COIN_DISBURSED, WRT.COUNT AS COUNT_OF_COIN_TRANSACTION, CASE WHEN WRRT.lender_id = 'YES' AND YBCD.id IS NOT NULL THEN toDate(addMinutes(YBCD.card_issued_date, 330)) WHEN WRRT.lender_id = 'SBM' AND SCD.id IS NOT NULL THEN toDate(addMinutes(SCD.card_issued_date, 330)) WHEN WRRT.lender_id = 'DCB' AND DCD.id IS NOT NULL THEN toDate(addMinutes(DCD.card_issued_date, 330)) WHEN WRRT.lender_id = 'IOB' AND IOBCD.id IS NOT NULL THEN toDate(addMinutes(IOBCD.card_issued_date, 330)) ELSE NULL END AS CARD_ISSUED_DATE, WRRT.disbursed_date AS coin_disbursed_date FROM WITH_REFERRAL_TRANSACTION WRRT FULL JOIN WITH_REWARD_TRANSACTION WRT ON WRT.customer_id = WRRT.CUSTOMER_ID LEFT JOIN db_novio.tbl_customers C FINAL ON C.id = coalesce(WRRT.CUSTOMER_ID, WRT.customer_id) LEFT JOIN ( SELECT id, argMax(credilio_lead_id, created_at) AS credilio_lead_id, argMax(status, created_at) AS status, argMax(card_issued_date, created_at) AS card_issued_date FROM db_novio.tbl_sbm_customer_details FINAL GROUP BY id ) SCD ON SCD.id = WRRT.lender_lead_id LEFT JOIN ( SELECT id, argMax(credilio_lead_id, created_at) AS credilio_lead_id, argMax(status, created_at) AS status, argMax(card_issued_date, created_at) AS card_issued_date FROM db_novio.tbl_yes_bank_customer_details FINAL GROUP BY id ) YBCD ON YBCD.id = WRRT.lender_lead_id LEFT JOIN ( SELECT id, argMax(credilio_lead_id, created_at) AS credilio_lead_id, argMax(status, created_at) AS status, argMax(card_issued_date, created_at) AS card_issued_date FROM db_novio.tbl_dcb_customer_details FINAL GROUP BY id ) DCD ON DCD.id = WRRT.lender_lead_id LEFT JOIN ( SELECT id, argMax(credilio_lead_id, created_at) AS credilio_lead_id, argMax(status, created_at) AS status, argMax(card_issued_date, created_at) AS card_issued_date FROM db_novio.tbl_iob_customer_details_novio FINAL GROUP BY id ) IOBCD ON IOBCD.id = WRRT.lender_lead_id LEFT JOIN WITH_LATEST_UPI UPI ON UPI.novio_code = C.code SETTINGS join_use_nulls = 1;`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }

  public async getReferEarnReferralReport(): Promise<ResultSet<'JSONEachRow'>> {
    const resultSet = await ClickHouse.query({
      query: `WITH WITH_UPI_STATS AS ( SELECT novio_code, countIf(type = 'BANK_ACCOUNT') AS bank_account_type_count, countIf(type = 'CREDIT') AS credit_account_type_count, argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT') AS latest_bank_vpa, max(created_at) AS latest_vpa_created_at FROM db_upi.tbl_customer_upi_accounts FINAL GROUP BY novio_code ), DEDUP_RH AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY referrer_id, referee_id ORDER BY created_at ASC) AS rn FROM db_novio.tbl_referral_history FINAL WHERE created_at BETWEEN CASE WHEN toDayOfMonth(today()) = 1 THEN toStartOfMonth(today() - INTERVAL 1 MONTH) ELSE toStartOfMonth(today()) END AND now() ) WHERE rn = 1 ), DEDUP_RRT AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY referrer_id, referee_id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_referral_reward_transactions FINAL WHERE recipient_type = 'REFEREE' ) WHERE rn = 1 ), DEDUP_SCD_REFEREE AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_sbm_customer_details FINAL ) WHERE rn = 1 ), DEDUP_DCD_REFEREE AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_dcb_customer_details FINAL ) WHERE rn = 1 ), DEDUP_YBCD_REFEREE AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_yes_bank_customer_details FINAL ) WHERE rn = 1 ), DEDUP_IOBCD_REFEREE AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_iob_customer_details_novio FINAL ) WHERE rn = 1 ), DEDUP_SCD AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_sbm_customer_details FINAL ) WHERE rn = 1 ), DEDUP_DCD AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_dcb_customer_details FINAL ) WHERE rn = 1 ), DEDUP_YBCD AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_yes_bank_customer_details FINAL ) WHERE rn = 1 ), DEDUP_IOBCD AS ( SELECT * FROM ( SELECT *, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn FROM db_novio.tbl_iob_customer_details_novio FINAL ) WHERE rn = 1 ) SELECT C_REFEREE.code AS referee_novio_id, REFEREE_UPI.bank_account_type_count AS referee_bank_account_type_count, REFEREE_UPI.credit_account_type_count AS referee_credit_account_type_count, REFEREE_UPI.latest_bank_vpa AS referee_latest_bank_vpa, toDate(REFEREE_UPI.latest_vpa_created_at) AS referee_latest_vpa_created_at, toDate(addMinutes(C_REFEREE.created_at, 330)) AS referee_registration_date, formatDateTime(addMinutes(C_REFEREE.created_at, 330), '%H:%i:%S') AS referee_registration_time, toDate(RH.created_at) AS referral_date, RRT.lender_id AS referee_lender_name, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN concat('#', toString(YBCD_REFEREE.credilio_lead_id)) WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN concat('#', toString(SCD_REFEREE.credilio_lead_id)) WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN concat('#', toString(DCD_REFEREE.credilio_lead_id)) WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN concat('#', toString(IOBCD_REFEREE.credilio_lead_id)) ELSE NULL END AS referee_credilio_lead_id, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFEREE.created_at, 330)) WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(SCD_REFEREE.created_at, 330)) WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(DCD_REFEREE.created_at, 330)) WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFEREE.created_at, 330)) ELSE NULL END AS referee_journey_start_date, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFEREE.created_at, 330), '%H:%i:%S') WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFEREE.created_at, 330), '%H:%i:%S') WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFEREE.created_at, 330), '%H:%i:%S') WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFEREE.created_at, 330), '%H:%i:%S') ELSE NULL END AS referee_journey_start_time, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN YBCD_REFEREE.status WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.status WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.status WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN IOBCD_REFEREE.status ELSE NULL END AS referee_status, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN YBCD_REFEREE.sub_status WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.sub_status WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.sub_status WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN IOBCD_REFEREE.sub_status ELSE NULL END AS referee_sub_status, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFEREE.card_issued_date, 330)) WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(SCD_REFEREE.card_issued_date, 330)) WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(DCD_REFEREE.card_issued_date, 330)) WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFEREE.card_issued_date, 330)) ELSE NULL END AS referee_card_issued_date, CASE WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFEREE.card_issued_date, 330), '%H:%i:%S') WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFEREE.card_issued_date, 330), '%H:%i:%S') WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFEREE.card_issued_date, 330), '%H:%i:%S') WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFEREE.card_issued_date, 330), '%H:%i:%S') ELSE NULL END AS referee_card_issued_time, CASE WHEN RRT.lender_id = 'YES' THEN NULL WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.credit_card_threshold WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.credit_card_threshold ELSE NULL END AS threshold, RRT.campaign_id AS campaign_name, C_REFERRER.code AS referrer_novio_id, REFERRER_UPI.bank_account_type_count AS referrer_bank_account_type_count, REFERRER_UPI.credit_account_type_count AS referrer_credit_account_type_count, REFERRER_UPI.latest_bank_vpa AS referrer_latest_bank_vpa, toDate(REFERRER_UPI.latest_vpa_created_at) AS referrer_latest_vpa_created_at, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN 'YES_BANK' WHEN SCD_REFERRER.id IS NOT NULL THEN 'SBM' WHEN DCD_REFERRER.id IS NOT NULL THEN 'DCB' WHEN IOBCD_REFERRER.id IS NOT NULL THEN 'IOB' ELSE NULL END AS referrer_lender_name, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN concat('#', toString(YBCD_REFERRER.credilio_lead_id)) WHEN SCD_REFERRER.id IS NOT NULL THEN concat('#', toString(SCD_REFERRER.credilio_lead_id)) WHEN DCD_REFERRER.id IS NOT NULL THEN concat('#', toString(DCD_REFERRER.credilio_lead_id)) WHEN IOBCD_REFERRER.id IS NOT NULL THEN concat('#', toString(IOBCD_REFERRER.credilio_lead_id)) ELSE NULL END AS referrer_credilio_lead_id, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFERRER.created_at, 330)) WHEN SCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(SCD_REFERRER.created_at, 330)) WHEN DCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(DCD_REFERRER.created_at, 330)) WHEN IOBCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFERRER.created_at, 330)) ELSE NULL END AS referrer_journey_start_date, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFERRER.created_at, 330), '%H:%i:%S') WHEN SCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFERRER.created_at, 330), '%H:%i:%S') WHEN DCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFERRER.created_at, 330), '%H:%i:%S') WHEN IOBCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFERRER.created_at, 330), '%H:%i:%S') ELSE NULL END AS referrer_journey_start_time, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN YBCD_REFERRER.status WHEN SCD_REFERRER.id IS NOT NULL THEN SCD_REFERRER.status WHEN DCD_REFERRER.id IS NOT NULL THEN DCD_REFERRER.status WHEN IOBCD_REFERRER.id IS NOT NULL THEN IOBCD_REFERRER.status ELSE NULL END AS referrer_status, CASE WHEN YBCD_REFERRER.id IS NOT NULL THEN YBCD_REFERRER.sub_status WHEN SCD_REFERRER.id IS NOT NULL THEN SCD_REFERRER.sub_status WHEN DCD_REFERRER.id IS NOT NULL THEN DCD_REFERRER.sub_status WHEN IOBCD_REFERRER.id IS NOT NULL THEN IOBCD_REFERRER.sub_status ELSE NULL END AS referrer_sub_status, RRT.referral_number FROM DEDUP_RH RH LEFT JOIN db_novio.tbl_customers C_REFERRER FINAL ON C_REFERRER.id = RH.referrer_id LEFT JOIN db_novio.tbl_customers C_REFEREE FINAL ON C_REFEREE.id = RH.referee_id LEFT JOIN DEDUP_RRT RRT ON RRT.referrer_id = RH.referrer_id AND RRT.referee_id = RH.referee_id LEFT JOIN DEDUP_SCD_REFEREE SCD_REFEREE ON SCD_REFEREE.id = RRT.lender_lead_id LEFT JOIN DEDUP_DCD_REFEREE DCD_REFEREE ON DCD_REFEREE.id = RRT.lender_lead_id LEFT JOIN DEDUP_YBCD_REFEREE YBCD_REFEREE ON YBCD_REFEREE.id = RRT.lender_lead_id LEFT JOIN DEDUP_IOBCD_REFEREE IOBCD_REFEREE ON IOBCD_REFEREE.id = RRT.lender_lead_id LEFT JOIN DEDUP_SCD SCD_REFERRER ON SCD_REFERRER.customer_id = RH.referrer_id LEFT JOIN DEDUP_DCD DCD_REFERRER ON DCD_REFERRER.customer_id = RH.referrer_id LEFT JOIN DEDUP_YBCD YBCD_REFERRER ON YBCD_REFERRER.customer_id = RH.referrer_id LEFT JOIN DEDUP_IOBCD IOBCD_REFERRER ON IOBCD_REFERRER.customer_id = RH.referrer_id LEFT JOIN WITH_UPI_STATS REFEREE_UPI ON REFEREE_UPI.novio_code = C_REFEREE.code LEFT JOIN WITH_UPI_STATS REFERRER_UPI ON REFERRER_UPI.novio_code = C_REFERRER.code ORDER BY RH.created_at DESC SETTINGS join_use_nulls = 1`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }

  public async getReferEarnAdminDownloadReport({
    customerCode,
    customerMobileNumber,
    fromDate,
    toDate,
  }: FetchAdminReportQueryType): Promise<ResultSet<'JSONEachRow'>> {
    const conditions: string[] = [];
    const queryParams: Record<string, string | number> = {
      fromDate,
      toDate,
    };

    if (customerCode) {
      conditions.push(`(C_REFERRER.code = {customerCode: String} OR C_REFEREE.code = {customerCode: String})`);
      queryParams.customerCode = customerCode;
    }

    if (customerMobileNumber) {
      conditions.push(
        `(M_REFERRER.mobile = {customerMobileNumber: UInt64} OR M_REFEREE.mobile = {customerMobileNumber: UInt64})`,
      );
      queryParams.customerMobileNumber = customerMobileNumber;
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = ` WITH
      WITH_UPI_STATS AS (
        SELECT
          novio_code,
          countIf(type = 'BANK_ACCOUNT') AS bank_account_type_count,
          countIf(type = 'CREDIT') AS credit_account_type_count,
          argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT') AS latest_bank_vpa,
          max(created_at) AS latest_vpa_created_at
        FROM
          db_upi.tbl_customer_upi_accounts FINAL
        GROUP BY
          novio_code
      )
    SELECT
      C_REFEREE.code AS referee_novio_id,
      REFEREE_UPI.bank_account_type_count AS referee_bank_account_type_count,
      REFEREE_UPI.credit_account_type_count AS referee_credit_account_type_count,
      REFEREE_UPI.latest_bank_vpa AS referee_latest_bank_vpa,
      toDate(REFEREE_UPI.latest_vpa_created_at) AS referee_latest_vpa_created_at,
      toDate(addMinutes(C_REFEREE.created_at, 330)) AS referee_registration_date,
      formatDateTime(addMinutes(C_REFEREE.created_at, 330), '%H:%i:%S') AS referee_registration_time,
      toDate(RH.created_at) AS referral_date,
      RRT.lender_id AS referee_lender_name,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN concat('#', toString(YBCD_REFEREE.credilio_lead_id))
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN concat('#', toString(SCD_REFEREE.credilio_lead_id))
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN concat('#', toString(DCD_REFEREE.credilio_lead_id))
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN concat('#', toString(IOBCD_REFEREE.credilio_lead_id))
        ELSE NULL
      END AS referee_credilio_lead_id,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFEREE.created_at, 330))
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(SCD_REFEREE.created_at, 330))
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(DCD_REFEREE.created_at, 330))
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFEREE.created_at, 330))
        ELSE NULL
      END AS referee_journey_start_date,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFEREE.created_at, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFEREE.created_at, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFEREE.created_at, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFEREE.created_at, 330), '%H:%i:%S')
        ELSE NULL
      END AS referee_journey_start_time,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN YBCD_REFEREE.status
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.status
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.status
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN IOBCD_REFEREE.status
        ELSE NULL
      END AS referee_status,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN YBCD_REFEREE.sub_status
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.sub_status
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.sub_status
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN IOBCD_REFEREE.sub_status
        ELSE NULL
      END AS referee_sub_status,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFEREE.card_issued_date, 330))
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(SCD_REFEREE.card_issued_date, 330))
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(DCD_REFEREE.card_issued_date, 330))
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFEREE.card_issued_date, 330))
        ELSE NULL
      END AS referee_card_issued_date,
      CASE
        WHEN RRT.lender_id = 'YES' AND YBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFEREE.card_issued_date, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFEREE.card_issued_date, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFEREE.card_issued_date, 330), '%H:%i:%S')
        WHEN RRT.lender_id = 'IOB' AND IOBCD_REFEREE.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFEREE.card_issued_date, 330), '%H:%i:%S')
        ELSE NULL
      END AS referee_card_issued_time,
      CASE
        WHEN RRT.lender_id = 'YES' THEN NULL
        WHEN RRT.lender_id = 'SBM' AND SCD_REFEREE.id IS NOT NULL THEN SCD_REFEREE.credit_card_threshold
        WHEN RRT.lender_id = 'DCB' AND DCD_REFEREE.id IS NOT NULL THEN DCD_REFEREE.credit_card_threshold
        ELSE NULL
      END AS threshold,
      RRT.campaign_id AS campaign_name,
      C_REFERRER.code AS referrer_novio_id,
      REFERRER_UPI.bank_account_type_count AS referrer_bank_account_type_count,
      REFERRER_UPI.credit_account_type_count AS referrer_credit_account_type_count,
      REFERRER_UPI.latest_bank_vpa AS referrer_latest_bank_vpa,
      toDate(REFERRER_UPI.latest_vpa_created_at) AS referrer_latest_vpa_created_at,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN 'YES_BANK'
        WHEN SCD_REFERRER.id IS NOT NULL THEN 'SBM'
        WHEN DCD_REFERRER.id IS NOT NULL THEN 'DCB'
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN 'IOB'
        ELSE NULL
      END AS referrer_lender_name,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN concat('#', toString(YBCD_REFERRER.credilio_lead_id))
        WHEN SCD_REFERRER.id IS NOT NULL THEN concat('#', toString(SCD_REFERRER.credilio_lead_id))
        WHEN DCD_REFERRER.id IS NOT NULL THEN concat('#', toString(DCD_REFERRER.credilio_lead_id))
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN concat('#', toString(IOBCD_REFERRER.credilio_lead_id))
        ELSE NULL
      END AS referrer_credilio_lead_id,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(YBCD_REFERRER.created_at, 330))
        WHEN SCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(SCD_REFERRER.created_at, 330))
        WHEN DCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(DCD_REFERRER.created_at, 330))
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN toDate(addMinutes(IOBCD_REFERRER.created_at, 330))
        ELSE NULL
      END AS referrer_journey_start_date,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(YBCD_REFERRER.created_at, 330), '%H:%i:%S')
        WHEN SCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(SCD_REFERRER.created_at, 330), '%H:%i:%S')
        WHEN DCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(DCD_REFERRER.created_at, 330), '%H:%i:%S')
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN formatDateTime(addMinutes(IOBCD_REFERRER.created_at, 330), '%H:%i:%S')
        ELSE NULL
      END AS referrer_journey_start_time,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN YBCD_REFERRER.status
        WHEN SCD_REFERRER.id IS NOT NULL THEN SCD_REFERRER.status
        WHEN DCD_REFERRER.id IS NOT NULL THEN DCD_REFERRER.status
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN IOBCD_REFERRER.status
        ELSE NULL
      END AS referrer_status,
      CASE
        WHEN YBCD_REFERRER.id IS NOT NULL THEN YBCD_REFERRER.sub_status
        WHEN SCD_REFERRER.id IS NOT NULL THEN SCD_REFERRER.sub_status
        WHEN DCD_REFERRER.id IS NOT NULL THEN DCD_REFERRER.sub_status
        WHEN IOBCD_REFERRER.id IS NOT NULL THEN IOBCD_REFERRER.sub_status
        ELSE NULL
      END AS referrer_sub_status,
      RRT.referral_number
    FROM (
      SELECT *
      FROM db_novio.tbl_referral_history FINAL
      WHERE created_at BETWEEN {fromDate: String} AND {toDate: String}
      ORDER BY referrer_id, referee_id, created_at ASC
      LIMIT 1 BY referrer_id, referee_id
    ) RH
      LEFT JOIN db_novio.tbl_customers C_REFERRER FINAL ON C_REFERRER.id = RH.referrer_id
      LEFT JOIN db_novio.tbl_customers C_REFEREE FINAL ON C_REFEREE.id = RH.referee_id
      ANY LEFT JOIN db_novio.tbl_mobiles M_REFERRER FINAL ON M_REFERRER.customer_id = C_REFERRER.id
      ANY LEFT JOIN db_novio.tbl_mobiles M_REFEREE FINAL ON M_REFEREE.customer_id = C_REFEREE.id
      LEFT JOIN (
        SELECT *
        FROM db_novio.tbl_referral_reward_transactions FINAL
        WHERE recipient_type = 'REFEREE'
        ORDER BY referrer_id, referee_id, created_at DESC
        LIMIT 1 BY referrer_id, referee_id
      ) RRT ON RRT.referrer_id = RH.referrer_id AND RRT.referee_id = RH.referee_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_sbm_customer_details FINAL
        ORDER BY id, created_at DESC
        LIMIT 1 BY id
      ) SCD_REFEREE ON SCD_REFEREE.id = RRT.lender_lead_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_dcb_customer_details FINAL
        ORDER BY id, created_at DESC
        LIMIT 1 BY id
      ) DCD_REFEREE ON DCD_REFEREE.id = RRT.lender_lead_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_yes_bank_customer_details FINAL
        ORDER BY id, created_at DESC
        LIMIT 1 BY id
      ) YBCD_REFEREE ON YBCD_REFEREE.id = RRT.lender_lead_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_iob_customer_details_novio FINAL
        ORDER BY id, created_at DESC
        LIMIT 1 BY id
      ) IOBCD_REFEREE ON IOBCD_REFEREE.id = RRT.lender_lead_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_sbm_customer_details FINAL
        ORDER BY customer_id, created_at DESC
        LIMIT 1 BY customer_id
      ) SCD_REFERRER ON SCD_REFERRER.customer_id = RRT.referrer_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_dcb_customer_details FINAL
        ORDER BY customer_id, created_at DESC
        LIMIT 1 BY customer_id
      ) DCD_REFERRER ON DCD_REFERRER.customer_id = RRT.referrer_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_yes_bank_customer_details FINAL
        ORDER BY customer_id, created_at DESC
        LIMIT 1 BY customer_id
      ) YBCD_REFERRER ON YBCD_REFERRER.customer_id = RRT.referrer_id
      LEFT JOIN (
        SELECT * FROM db_novio.tbl_iob_customer_details_novio FINAL
        ORDER BY customer_id, created_at DESC
        LIMIT 1 BY customer_id
      ) IOBCD_REFERRER ON IOBCD_REFERRER.customer_id = RRT.referrer_id
      LEFT JOIN WITH_UPI_STATS REFEREE_UPI ON REFEREE_UPI.novio_code = C_REFEREE.code
      LEFT JOIN WITH_UPI_STATS REFERRER_UPI ON REFERRER_UPI.novio_code = C_REFERRER.code
    ${whereClause}
    ORDER BY RH.created_at DESC
    SETTINGS join_use_nulls = 1`;

    const resultSet = await ClickHouse.query({
      query: sql,
      format: 'JSONEachRow',
      query_params: queryParams,
    });

    return resultSet;
  }

  public async referEarnPayoutReport(
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
  ): Promise<ResultSet<'JSONEachRow'>> {
    if (options.countOnly) {
      const resultSet = await ClickHouse.query({
        query: `WITH with_upi_stats AS ( SELECT novio_code, argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT' AND is_primary = true) AS primary_bank_vpa, argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT') AS latest_bank_vpa FROM db_upi.tbl_customer_upi_accounts FINAL GROUP BY novio_code ) SELECT count(1) AS count FROM db_novio.tbl_referral_reward_transactions AS rrt FINAL LEFT JOIN db_novio.tbl_customers AS c_referrer FINAL ON c_referrer.id = rrt.referrer_id LEFT JOIN db_novio.tbl_customers AS c_referee FINAL ON c_referee.id = rrt.referee_id LEFT JOIN db_novio.tbl_sbm_customer_details AS scd_referee FINAL ON scd_referee.id = rrt.lender_lead_id AND scd_referee.card_issued = true LEFT JOIN db_novio.tbl_dcb_customer_details AS dcd_referee FINAL ON dcd_referee.id = rrt.lender_lead_id AND dcd_referee.card_issued = true LEFT JOIN db_novio.tbl_yes_bank_customer_details AS ybcd_referee FINAL ON ybcd_referee.id = rrt.lender_lead_id AND ybcd_referee.is_card_issued = true LEFT JOIN db_novio.tbl_iob_customer_details_novio AS iobcd_referee FINAL ON iobcd_referee.id = rrt.lender_lead_id AND iobcd_referee.card_issued = true LEFT JOIN with_upi_stats AS referee_upi ON referee_upi.novio_code = c_referee.code LEFT JOIN with_upi_stats AS referrer_upi ON referrer_upi.novio_code = c_referrer.code WHERE rrt.journey_status = 'CARD_ISSUED' AND rrt.status = 'PAYOUT_PENDING' AND rrt.is_payout_sent = false AND isNull(rrt.payout_sent_at) AND ( ( rrt.recipient_type = 'REFERRER' AND coalesce(referrer_upi.primary_bank_vpa, referrer_upi.latest_bank_vpa) IS NOT NULL ) OR ( rrt.recipient_type = 'REFEREE' AND coalesce(referee_upi.primary_bank_vpa, referee_upi.latest_bank_vpa) IS NOT NULL ) ) AND ( (scd_referee.card_issued = true) OR (dcd_referee.card_issued = true) OR (ybcd_referee.is_card_issued = true) OR (iobcd_referee.card_issued = true) );`,
        format: 'JSONEachRow',
      });
      return resultSet;
    }
    const resultSet = await ClickHouse.query({
      query: `WITH with_upi_stats AS ( SELECT novio_code, argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT' AND is_primary = true) AS primary_bank_vpa, argMaxIf(vpa, created_at, type = 'BANK_ACCOUNT') AS latest_bank_vpa FROM db_upi.tbl_customer_upi_accounts FINAL GROUP BY novio_code ) SELECT rrt.id AS id, rrt.lender_id AS lender_id, CASE WHEN rrt.lender_id = 'YES' THEN toDate(addMinutes(ybcd_referee.card_issued_date, 330)) WHEN rrt.lender_id = 'SBM' THEN toDate(addMinutes(scd_referee.card_issued_date, 330)) WHEN rrt.lender_id = 'DCB' THEN toDate(addMinutes(dcd_referee.card_issued_date, 330)) WHEN rrt.lender_id = 'IOB' THEN toDate(addMinutes(iobcd_referee.card_issued_date, 330)) ELSE NULL END AS card_issued_date, CASE WHEN rrt.lender_id = 'YES' THEN concat('#', toString(ybcd_referee.credilio_lead_id)) WHEN rrt.lender_id = 'SBM' THEN concat('#', toString(scd_referee.credilio_lead_id)) WHEN rrt.lender_id = 'DCB' THEN concat('#', toString(dcd_referee.credilio_lead_id)) WHEN rrt.lender_id = 'IOB' THEN concat('#', toString(iobcd_referee.credilio_lead_id)) ELSE NULL END AS credilio_lead_id, CASE WHEN rrt.recipient_type = 'REFERRER' THEN c_referrer.code ELSE c_referee.code END AS novio_id, CASE WHEN rrt.recipient_type = 'REFERRER' THEN m_referrer.mobile ELSE m_referee.mobile END AS mobile_no, CASE WHEN rrt.recipient_type = 'REFERRER' THEN c_referrer.full_name ELSE c_referee.full_name END AS name, CASE WHEN rrt.recipient_type = 'REFERRER' THEN coalesce(referrer_upi.primary_bank_vpa, referrer_upi.latest_bank_vpa) ELSE coalesce(referee_upi.primary_bank_vpa, referee_upi.latest_bank_vpa) END AS vpa_id, rrt.recipient_type AS type, c_referee.code AS referee_novio_id, rrt.amount AS payment_amount, CASE WHEN rrt.lender_id = 'YES' THEN '5000' WHEN rrt.lender_id = 'SBM' THEN JSONExtractString(scd_referee.meta, 'initialFdAmount') WHEN rrt.lender_id = 'DCB' THEN JSONExtractString(dcd_referee.meta, 'initialFdAmount') WHEN rrt.lender_id = 'IOB' THEN JSONExtractString(iobcd_referee.meta, 'initialFdAmount') ELSE NULL END AS initial_fd_amount, CASE WHEN rrt.lender_id = 'YES' THEN 5000 WHEN rrt.lender_id = 'SBM' THEN scd_referee.credit_card_threshold WHEN rrt.lender_id = 'DCB' THEN dcd_referee.credit_card_threshold WHEN rrt.lender_id = 'IOB' THEN iobcd_referee.fd_amount ELSE NULL END AS fd_amount, rrt.campaign_id AS campaign_name, rrt.status AS payment_status, '' AS payment_date, rrt.utr AS utr, '' AS comment, '' AS remark FROM db_novio.tbl_referral_reward_transactions AS rrt FINAL LEFT JOIN db_novio.tbl_customers AS c_referrer FINAL ON c_referrer.id = rrt.referrer_id LEFT JOIN db_novio.tbl_mobiles AS m_referrer FINAL ON m_referrer.customer_id = c_referrer.id LEFT JOIN db_novio.tbl_customers AS c_referee FINAL ON c_referee.id = rrt.referee_id LEFT JOIN db_novio.tbl_mobiles AS m_referee FINAL ON m_referee.customer_id = c_referee.id LEFT JOIN db_novio.tbl_sbm_customer_details AS scd_referee FINAL ON scd_referee.id = rrt.lender_lead_id AND scd_referee.card_issued = true LEFT JOIN db_novio.tbl_dcb_customer_details AS dcd_referee FINAL ON dcd_referee.id = rrt.lender_lead_id AND dcd_referee.card_issued = true LEFT JOIN db_novio.tbl_yes_bank_customer_details AS ybcd_referee FINAL ON ybcd_referee.id = rrt.lender_lead_id AND ybcd_referee.is_card_issued = true LEFT JOIN db_novio.tbl_iob_customer_details_novio AS iobcd_referee FINAL ON iobcd_referee.id = rrt.lender_lead_id AND iobcd_referee.card_issued = true LEFT JOIN with_upi_stats AS referee_upi ON referee_upi.novio_code = c_referee.code LEFT JOIN with_upi_stats AS referrer_upi ON referrer_upi.novio_code = c_referrer.code WHERE rrt.journey_status = 'CARD_ISSUED' AND rrt.status = 'PAYOUT_PENDING' AND rrt.is_payout_sent = false AND isNull(rrt.payout_sent_at) AND ( ( rrt.recipient_type = 'REFERRER' AND coalesce(referrer_upi.primary_bank_vpa, referrer_upi.latest_bank_vpa) IS NOT NULL ) OR ( rrt.recipient_type = 'REFEREE' AND coalesce(referee_upi.primary_bank_vpa, referee_upi.latest_bank_vpa) IS NOT NULL ) ) AND ( (scd_referee.card_issued = true) OR (dcd_referee.card_issued = true) OR (ybcd_referee.is_card_issued = true) OR (iobcd_referee.card_issued = true) ) ORDER BY rrt.created_at ASC LIMIT ${
        options.batchSize ?? 1000
      } OFFSET ${options.offset ?? 0}`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }
}

export default new ReferEarnService();
