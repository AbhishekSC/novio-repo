import ClickHouse from '@ioc:Adonis/Addons/ClickHouse';

export type SbmCallbackReportRow = {
  customer_id: string;
  code: string | null;
  mobile: number | null;
  full_name: string | null;
  credilio_lead_id: number | null;
  event_name: string | null;
  event_code: string | null;
  event_type: string | null;
  event_message: string | null;
  event_status: string | null;
  response: string | null;
  status: string | null;
  sub_status: string | null;
  create_date: string;
  create_time: string;
  is_last: string;
};

export type SpenseCallbackFilters = {
  fromDate?: string;
  toDate?: string;
  spenseWebhookName?: string;
  customerCode?: string;
};

export type SpenseCallbackReportRow = {
  customer_id: string;
  code: string | null;
  bureau_rating: string | null;
  full_name: string | null;
  credilio_lead_id: string | null;
  event_name: string | null;
  event_code: string | null;
  event_type: string | null;
  event_message: string | null;
  event_status: string | null;
  response: Record<string, unknown>;
  status: string | null;
  sub_status: string | null;
  create_date: string;
  create_time: string;
  is_last: string;
};

class SpenseCallbackService {
  public async getSbmCallbackReportCount(fromDate: string, toDate: string): Promise<number> {
    const resultSet = await ClickHouse.query({
      query: `
        SELECT count(*) AS count
        FROM db_novio.tbl_customer_spense_timelines FINAL
        WHERE event_name LIKE 'BANKING_ONBOARDING%'
          AND created_at BETWEEN {fromDate: String} AND {toDate: String}
      `,
      format: 'JSONEachRow',
      query_params: { fromDate, toDate },
    });
    const [row] = await resultSet.json<{ count: string }>();
    return Number(row?.count ?? 0);
  }

  public async getSbmCallbackReport(
    fromDate: string,
    toDate: string,
    options: { offset: number; limit: number },
  ): Promise<SbmCallbackReportRow[]> {
    const resultSet = await ClickHouse.query({
      query: `
        SELECT
          concat('#', toString(customer_id)) AS customer_id,
          code,
          mobile,
          full_name,
          credilio_lead_id,
          event_name,
          event_code,
          event_type,
          event_message,
          event_status,
          response,
          status,
          sub_status,
          create_date,
          create_time,
          if(rn = 1, 'TRUE', 'FALSE') AS is_last
        FROM (
          SELECT
            cst.customer_id AS customer_id,
            c.code AS code,
            m.mobile AS mobile,
            c.full_name AS full_name,
            scd.credilio_lead_id AS credilio_lead_id,
            cst.event_name AS event_name,
            JSONExtractString(cst.response, 'event', 'data', 'code') AS event_code,
            JSONExtractString(cst.response, 'event', 'data', 'type') AS event_type,
            JSONExtractString(cst.response, 'event', 'data', 'message') AS event_message,
            JSONExtractString(cst.response, 'event', 'data', 'status') AS event_status,
            cst.response AS response,
            cst.status AS status,
            cst.sub_status AS sub_status,
            formatDateTime(addMinutes(cst.created_at, 330), '%d/%m/%Y') AS create_date,
            formatDateTime(addMinutes(cst.created_at, 330), '%I:%m:%S %p') AS create_time,
            row_number() OVER (PARTITION BY cst.customer_id ORDER BY cst.created_at DESC) AS rn,
            cst.id AS id
          FROM db_novio.tbl_customer_spense_timelines cst FINAL
          LEFT JOIN db_novio.tbl_customers c FINAL ON c.id = cst.customer_id
          ANY LEFT JOIN db_novio.tbl_sbm_customer_details scd FINAL ON scd.customer_id = cst.customer_id
          ANY LEFT JOIN db_novio.tbl_mobiles m FINAL ON m.customer_id = c.id
          WHERE cst.event_name LIKE 'BANKING_ONBOARDING%'
            AND cst.created_at BETWEEN {fromDate: String} AND {toDate: String}
        )
        ORDER BY id DESC
        LIMIT {limit: UInt32} OFFSET {offset: UInt32}
        SETTINGS join_use_nulls = 1
      `,
      format: 'JSONEachRow',
      query_params: { fromDate, toDate, limit: options.limit, offset: options.offset },
    });

    return resultSet.json<SbmCallbackReportRow>();
  }

  public async getSpenseCallbackReportCount(filters: SpenseCallbackFilters): Promise<number> {
    const { whereClause, queryParams } = this.buildSpenseCallbackFilters(filters);
    const resultSet = await ClickHouse.query({
      query: `
        SELECT count(*) AS count
        FROM db_novio.tbl_customer_spense_timelines cst FINAL
        LEFT JOIN db_novio.tbl_customers c FINAL ON c.id = cst.customer_id
        ${whereClause}
      `,
      format: 'JSONEachRow',
      query_params: queryParams,
    });
    const [row] = await resultSet.json<{ count: string }>();
    return Number(row?.count ?? 0);
  }

  public async getSpenseCallbackReport(
    filters: SpenseCallbackFilters,
    options: { offset: number; limit: number },
  ): Promise<SpenseCallbackReportRow[]> {
    const { whereClause, queryParams } = this.buildSpenseCallbackFilters(filters);
    const resultSet = await ClickHouse.query({
      query: `
        SELECT
          concat('#', toString(customer_id)) AS customer_id,
          code,
          bureau_rating,
          full_name,
          credilio_lead_id,
          event_name,
          event_code,
          event_type,
          event_message,
          event_status,
          response,
          status,
          sub_status,
          create_date,
          create_time,
          if(rn = 1, 'TRUE', 'FALSE') AS is_last
        FROM (
          SELECT
            cst.customer_id AS customer_id,
            c.code AS code,
            c.full_name AS full_name,
            JSONExtractString(c.meta, 'bureauRating') AS bureau_rating,
            concat('#', toString(scd.credilio_lead_id)) AS credilio_lead_id,
            cst.event_name AS event_name,
            JSONExtractString(cst.response, 'event', 'data', 'code') AS event_code,
            JSONExtractString(cst.response, 'event', 'data', 'type') AS event_type,
            JSONExtractString(cst.response, 'event', 'data', 'message') AS event_message,
            JSONExtractString(cst.response, 'event', 'data', 'status') AS event_status,
            cst.response AS response,
            cst.status AS status,
            cst.sub_status AS sub_status,
            formatDateTime(addMinutes(cst.created_at, 330), '%d/%m/%Y') AS create_date,
            formatDateTime(addMinutes(cst.created_at, 330), '%I:%m:%S %p') AS create_time,
            row_number() OVER (PARTITION BY cst.customer_id ORDER BY cst.created_at DESC) AS rn,
            cst.id AS id
          FROM db_novio.tbl_customer_spense_timelines cst FINAL
          LEFT JOIN db_novio.tbl_customers c FINAL ON c.id = cst.customer_id
          ANY LEFT JOIN db_novio.tbl_sbm_customer_details scd FINAL ON scd.customer_id = cst.customer_id
          ${whereClause}
        )
        ORDER BY id DESC
        LIMIT {limit: UInt32} OFFSET {offset: UInt32}
        SETTINGS join_use_nulls = 1
      `,
      format: 'JSONEachRow',
      query_params: { ...queryParams, limit: options.limit, offset: options.offset },
    });

    const rows = await resultSet.json<Omit<SpenseCallbackReportRow, 'response'> & { response: string | null }>();
    return rows.map((row) => ({
      ...row,
      response: row.response ? (JSON.parse(row.response) as Record<string, unknown>) : {},
    }));
  }

  private buildSpenseCallbackFilters(filters: SpenseCallbackFilters): {
    whereClause: string;
    queryParams: Record<string, string>;
  } {
    const { fromDate, toDate, spenseWebhookName, customerCode } = filters;
    const conditions: string[] = [];
    const queryParams: Record<string, string> = {};

    if (fromDate && toDate) {
      conditions.push(`cst.created_at BETWEEN {fromDate: String} AND {toDate: String}`);
      queryParams.fromDate = fromDate;
      queryParams.toDate = toDate;
    }

    if (spenseWebhookName) {
      conditions.push(`cst.event_name = {spenseWebhookName: String}`);
      queryParams.spenseWebhookName = spenseWebhookName;
    }

    if (customerCode) {
      conditions.push(`c.code = {customerCode: String}`);
      queryParams.customerCode = customerCode;
    }

    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      queryParams,
    };
  }
}

export default new SpenseCallbackService();
