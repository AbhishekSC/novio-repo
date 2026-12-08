import ClickHouse from '@ioc:Adonis/Addons/ClickHouse';
import { ResultSet } from '@clickhouse/client';
import { OliveUpiTransactionSubTypeEnum, OliveUpiWebhookLogStatusEnum } from 'Contracts/enums/OliveUpi';

class UpiTransactionService {
  public async getUpiRawReport(): Promise<ResultSet<'JSONEachRow'>> {
    const resultSet = await ClickHouse.query({
      query: `WITH if(toDayOfMonth(today()) = 1, toStartOfMonth(today() - toIntervalMonth(1)), toStartOfMonth(today())) AS start_date SELECT JSONExtractString(response, 'partnerCustId') AS customer_id, transaction_id, JSONExtractString(response, 'tranType') AS transaction_type, addMinutes(created_at, 330) AS created_at, response FROM db_upi.tbl_upi_webhook_logs FINAL WHERE created_at >= start_date ORDER BY created_at ASC`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }

  public async getUpiParsedReport(): Promise<ResultSet<'JSONEachRow'>> {
    const resultSet = await ClickHouse.query({
      query: `WITH DATE AS ( SELECT CASE WHEN toDayOfMonth(today()) = 1 THEN toStartOfMonth(today() - INTERVAL 1 MONTH) ELSE toStartOfMonth(today()) END AS START ) SELECT concat('#', toString(id)) AS ID, novio_code AS CUSTOMER_ID, addMinutes(created_at, 330) AS CREATED_AT, url_type AS TRANSACTION_TYPE, transaction_id AS TRANSACTION_ID, api AS RESPONSE_API, concat('#', 'rrn') AS RESPONSE_RRN, 'code' AS RESPONSE_CODE, 'amount' AS RESPONSE_AMOUNT, 'result' AS RESPONSE_RESULT, concat('#', 'order_id') AS RESPONSE_ORDER_ID, 'purpose' AS RESPONSE_PURPOSE, 'remarks' AS RESPONSE_REMARKS, 'sub_type' AS RESPONSE_SUB_TYPE, 'initmode' AS RESPONSE_INIT_MODE, 'prod_type' AS RESPONSE_PROD_TYPE, 'tran_type' AS RESPONSE_TRAN_TYPE, payee_mcc AS RESPONSE_PAYEE_CODE, payee_ifsc AS RESPONSE_PAYEE_IFSC, payee_account_type AS RESPONSE_PAYEE_ACCOUNT_TYPE, concat('#', toString(payee_account_number)) AS RESPONSE_PAYEE_ACCOUNT_NUMBER, payer_mcc AS RESPONSE_PAYER_CODE, payer_ifsc AS RESPONSE_PAYER_IFSC, payer_account_type AS RESPONSE_PAYER_ACCOUNT_TYPE, concat('#', toString(payer_account_number)) AS RESPONSE_PAYER_ACCOUNT_NUMBER FROM db_upi.tbl_upi_transactions FINAL WHERE created_at >= ( SELECT START FROM DATE ) ORDER BY created_at;`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }

  public async getCustomerUpiTransactionCount(novioCode: string): Promise<ResultSet<'JSONEachRow'>> {
    const resultSet = await ClickHouse.query({
      query: `select count(1) as count from db_upi.tbl_upi_transactions ut FINAL where ut.sub_type='${OliveUpiTransactionSubTypeEnum.DEBIT}' and ut.result='${OliveUpiWebhookLogStatusEnum.SUCCESS}' and ut.novio_code='${novioCode}'`,
      format: 'JSONEachRow',
    });
    return resultSet;
  }
}

export default new UpiTransactionService();
