import ClickHouse from '@ioc:Adonis/Addons/ClickHouse';

class UpiCustomerAccountService {
  public async getNovioCardUpiCustomerCodes(): Promise<string[]> {
    const resultSet = await ClickHouse.query({
      query: `SELECT DISTINCT novio_code AS novioCode FROM db_upi.tbl_customer_upi_accounts FINAL WHERE is_novio_card = true`,
      format: 'JSONEachRow',
    });
    const rows = (await resultSet.json()) as Array<{ novioCode: string }>;
    return rows.map((row) => row.novioCode).filter(Boolean);
  }
}

export default new UpiCustomerAccountService();
