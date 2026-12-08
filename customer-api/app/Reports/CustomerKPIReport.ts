import GetFilterCustomerLeadsService, {
  FilterCustomerLeadResponseType,
  GetFilterCustomerLeadRequestDataType,
} from 'App/Libraries/CredilioApi/GetFilterCustomerLeads';
import { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { LenderEnum } from 'Contracts/enums/Lender';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { DateTime } from 'luxon';
import Excel from 'exceljs';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import fs from 'fs';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { logger } from '@poppinss/cliui';
import { ReportTypeEnum } from 'Contracts/enums/CustomerCreditCard';
import Database from '@ioc:Adonis/Lucid/Database';
import { ValuePackType } from 'Contracts/types/ValuePack';

type AllCountType = {
  lastMonthCount: number | string;
  currentMonthCount: number | string;
  currentDateCount: number | string;
  lastHourCount: number | string;
};

type AllCountNumberType = {
  lastMonthCount: number;
  currentMonthCount: number;
  currentDateCount: number;
  lastHourCount: number;
};

type BrandPackQueryResultDataType = {
  meta: PaymentTransactionMetaType | ValuePackType;
  valuePackId: string;
} & AllCountNumberType;

type BrandPackSummaryDataType = {
  price: number;
  name: string;
  valuePackId: string;
  subBrands: string;
} & AllCountNumberType;

enum SummaryOpetationEnum {
  COUNT,
  UNIQUE_COUNT,
  SUM,
}

const FAILED_TRANSACTION_STATUSES = [
  PaymentTransactionStatusEnum.PENDING,
  PaymentTransactionStatusEnum.REFUND,
  PaymentTransactionStatusEnum.CANCEL,
  PaymentTransactionStatusEnum.FAILED,
];

export type WorksheetColumnAndRowsType = {
  CREDIT_CARD: {
    column: {
      name: string;
    }[];
    row: (string | number)[][];
  };
};

export type ReportColumnHeaderType = {
  name: string;
};

export type KPIBodyType = {
  column: ReportColumnHeaderType[];
  row: (string | number)[][];
};

export type WorksheetType = {
  worksheet: Excel.Worksheet;
  worksheetColumnAndRows: WorksheetColumnAndRowsType;
  KPIBody?: KPIBodyType;
};

export type ReportData = {
  [ProductEnum.CREDIT_CARD]: SummaryReportRowData;
};

const rowDataMapping = {
  visitedCustomerCount: 'No. of Users visited brand pack sections',
  totalCustomerAttemptToPurchase: 'No. of users attempted to purchase',
  totalCustomerPurchased: 'No. of Users purchased',
  totalBrandPackPurchased: 'Total Brand Pack Purchased',
  averageBrandPackPurchasedPerCustomer: 'Average Brand pack purchase per customer',
  totalFailedPurchases: 'Failed purchases :',
  failedPurchases: 'Failed',
  cancelPurchases: 'Cancelled',
  pendingPurchases: 'Pending',
  refundPurchases: 'Refunded',
  failedSuccessRatio: 'Failed Transaction/Successful Transaction',
  totalValuePackPurchased: 'Total Value of packs purchased',
  averageBrandPackValue: 'Average Brand Pack Value',
  totalComplimentaryBrandPack: 'Total Complementary Brand pack Count',
  totalNovioApplicationCount: '1.Total Application on novio',
  totalCardNotSelectedApplicationCount: '1.1 Card Not selected',
  totalOtherCreditCardSelectedApplicationCount: '1.2 Other Credit Cards Selected',
  totalOtherCreditCardIssuedApplicationCount: '1.2.1 Other Card Issued',
  totalSBMApplicationsCount: '1.3 SBM Card selected',
  totalSBMIssuedApplicationsCount: '1.3.1 SBM Card Issued',
};

export type SummaryReportRowData = Record<
  string,
  {
    visitedCustomerCount: number;
    totalCustomerAttemptToPurchase: number;
    totalCustomerPurchased: number;
    totalBrandPackPurchased: number;
    averageBrandPackPurchasedPerCustomer: number;
    totalFailedPurchases: number;
    failedPurchases: number;
    cancelPurchases: number;
    pendingPurchases: number;
    refundPurchases: number;
    failedSuccessRatio: number;
    totalValuePackPurchased: number;
    averageBrandPackValue: number;
    totalComplimentaryBrandPack: number;
    totalNovioApplicationCount: number;
    totalCardNotSelectedApplicationCount: number;
    totalOtherCreditCardSelectedApplicationCount: number;
    totalOtherCreditCardIssuedApplicationCount: number;
    totalSBMApplicationsCount: number;
    totalSBMIssuedApplicationsCount: number;
  }
>;

type CustomerApplicationCountDataType = {
  totalNovioApplicationCount: AllCountType;
  totalCardNotSelectedApplicationCount: AllCountType;
  totalOtherCreditCardSelectedApplicationCount: AllCountType;
  totalOtherCreditCardIssuedApplicationCount: AllCountType;
  totalSBMApplicationsCount: AllCountType;
  totalSBMIssuedApplicationsCount: AllCountType;
};

type BrandPackCountDataType = {
  totalCustomerAttemptToPurchase: AllCountType;
  totalCustomerPurchased: AllCountType;
  totalBrandPackPurchased: AllCountType;
  averageBrandPackPurchasedPerCustomer: AllCountType;
  totalFailedPurchases: AllCountType;
  failedPurchases: AllCountType;
  cancelPurchases: AllCountType;
  pendingPurchases: AllCountType;
  refundPurchases: AllCountType;
  failedSuccessRatio: AllCountType;
  totalValuePackPurchased: AllCountType;
  averageBrandPackValue: AllCountType;
  totalComplimentaryBrandPack: AllCountType;
};

type BrandPackResultSetDataType = {
  lastMonthUniqueCount: number;
  currentMonthUniqueCount: number;
  currentDateUniqueCount: number;
  lastHourUniqueCount: number;
  lastMonthCount: number;
  currentMonthCount: number;
  currentDateCount: number;
  lastHourCount: number;
  lastMonthTotal: number;
  currentMonthTotal: number;
  currentDateTotal: number;
  lastHourTotal: number;
  transactionStatus: PaymentTransactionStatusEnum;
};

export default class CustomerKPIReport {
  public getDateRange(): string {
    return `WITH DATES AS (SELECT 
      DATE_TRUNC('MONTH', NOW() - '1 MONTH'::INTERVAL) - '5:30 HOURS'::INTERVAL AS last_month_start,
      DATE_TRUNC('MONTH', NOW()) - '1 SEC'::INTERVAL - '5:30 HOURS'::INTERVAL AS last_month_end,
      DATE_TRUNC('MONTH', NOW()) - '5:30 HOURS'::INTERVAL AS current_month_start,
      DATE_TRUNC('MONTH', NOW() + '1 MONTH'::INTERVAL) - '1 SEC'::INTERVAL - '5:30 HOURS'::INTERVAL AS current_month_end,
      DATE_TRUNC('DAY', NOW()) - '5:30 HOURS'::INTERVAL AS today_start,
      DATE_TRUNC('DAY', NOW() + '1 DAY'::INTERVAL) - '1 SEC'::INTERVAL - '5:30 HOURS'::INTERVAL AS today_end,
      DATE_TRUNC('HOUR', NOW() + '5:30 HOURS'::INTERVAL) - '6:30 HOURS'::INTERVAL AS last_hour_start,
      DATE_TRUNC('HOUR', NOW() + '5:30 HOURS'::INTERVAL) - '1 SEC'::INTERVAL - '5:30 HOURS'::INTERVAL AS last_hour_end)`;
  }

  public getCalculatedCount(DividendData: AllCountType, DivisorData: AllCountType): AllCountType {
    return {
      lastMonthCount: DivisorData.lastMonthCount
        ? (Number(DividendData.lastMonthCount) / Number(DivisorData.lastMonthCount)).toFixed(2)
        : 0,
      currentMonthCount: DivisorData.currentMonthCount
        ? (Number(DividendData.currentMonthCount) / Number(DivisorData.currentMonthCount)).toFixed(2)
        : 0,
      currentDateCount: DivisorData.currentDateCount
        ? (Number(DividendData.currentDateCount) / Number(DivisorData.currentDateCount)).toFixed(2)
        : 0,
      lastHourCount: DivisorData.lastHourCount
        ? (Number(DividendData.lastHourCount) / Number(DivisorData.lastHourCount)).toFixed(2)
        : 0,
    };
  }

  public calculateAndconvertToPercentage(DividendData: AllCountType, DivisorData: AllCountType): AllCountType {
    const defaultValue = '0.00%';
    return {
      lastMonthCount: DivisorData.lastMonthCount
        ? `${((Number(DividendData.lastMonthCount) / Number(DivisorData.lastMonthCount)) * 100).toFixed(2)}%`
        : defaultValue,
      currentMonthCount: DivisorData.currentMonthCount
        ? `${((Number(DividendData.currentMonthCount) / Number(DivisorData.currentMonthCount)) * 100).toFixed(2)}%`
        : defaultValue,
      currentDateCount: DivisorData.currentDateCount
        ? `${((Number(DividendData.currentDateCount) / Number(DivisorData.currentDateCount)) * 100).toFixed(2)}%`
        : defaultValue,
      lastHourCount: DivisorData.lastHourCount
        ? `${((Number(DividendData.lastHourCount) / Number(DivisorData.lastHourCount)) * 100).toFixed(2)}%`
        : defaultValue,
    };
  }

  public async getVisitedCustomerCount(): Promise<AllCountType> {
    const query = `${this.getDateRange()}
    SELECT 
      COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
      COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
      COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
      COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount"
    FROM 
      tbl_customer_timelines 
    WHERE 
      status = '${TimelineStatusEnum.VALUE_PACKS_FETCHED}' 
      AND created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)`;

    const result = await Database.rawQuery(query);
    const { lastMonthCount, currentMonthCount, currentDateCount, lastHourCount } = result.rows[0] as AllCountType;
    return {
      lastMonthCount,
      currentMonthCount,
      currentDateCount,
      lastHourCount,
    };
  }

  public getSummary(records: FilterCustomerLeadResponseType[] | BrandPackSummaryDataType[]): AllCountType {
    const result = {
      lastHourCount: 0,
      currentDateCount: 0,
      currentMonthCount: 0,
      lastMonthCount: 0,
    };
    return records.reduce((previous, current) => {
      return {
        lastHourCount: previous.lastHourCount + current.lastHourCount,
        currentDateCount: previous.currentDateCount + current.currentDateCount,
        currentMonthCount: previous.currentMonthCount + current.currentMonthCount,
        lastMonthCount: previous.lastMonthCount + current.lastMonthCount,
      };
    }, result);
  }

  public getTransactionSummary(
    records: BrandPackResultSetDataType[],
    statuses: PaymentTransactionStatusEnum[],
    operationType?: SummaryOpetationEnum,
  ): AllCountType {
    const result = {
      lastHourCount: 0,
      currentDateCount: 0,
      currentMonthCount: 0,
      lastMonthCount: 0,
    };

    if (operationType === SummaryOpetationEnum.SUM) {
      return records.reduce((previous, current) => {
        if (statuses.length && !statuses.includes(current.transactionStatus)) {
          return previous;
        }
        return {
          lastHourCount: previous.lastHourCount + current.lastHourTotal,
          currentDateCount: previous.currentDateCount + current.currentDateTotal,
          currentMonthCount: previous.currentMonthCount + current.currentMonthTotal,
          lastMonthCount: previous.lastMonthCount + current.lastMonthTotal,
        };
      }, result);
    } else if (operationType === SummaryOpetationEnum.UNIQUE_COUNT) {
      return records.reduce((previous, current) => {
        if (statuses.length && !statuses.includes(current.transactionStatus)) {
          return previous;
        }
        return {
          lastHourCount: previous.lastHourCount + current.lastHourUniqueCount,
          currentDateCount: previous.currentDateCount + current.currentDateUniqueCount,
          currentMonthCount: previous.currentMonthCount + current.currentMonthUniqueCount,
          lastMonthCount: previous.lastMonthCount + current.lastMonthUniqueCount,
        };
      }, result);
    } else {
      return records.reduce((previous, current) => {
        if (statuses.length && current?.transactionStatus && !statuses.includes(current.transactionStatus)) {
          return previous;
        }
        return {
          lastHourCount: previous.lastHourCount + current.lastHourCount,
          currentDateCount: previous.currentDateCount + current.currentDateCount,
          currentMonthCount: previous.currentMonthCount + current.currentMonthCount,
          lastMonthCount: previous.lastMonthCount + current.lastMonthCount,
        };
      }, result);
    }
  }

  public async getBrandPackCount(): Promise<BrandPackCountDataType> {
    const brandPackQuery = `${this.getDateRange()}
      SELECT 
        COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthUniqueCount",
        COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthUniqueCount",
        COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateUniqueCount",
        COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourUniqueCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount",
        SUM(amount) FILTER (WHERE transaction_status = 'SUCCESS' AND created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthTotal",
        SUM(amount) FILTER (WHERE transaction_status = 'SUCCESS' AND created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthTotal",
        SUM(amount) FILTER (WHERE transaction_status = 'SUCCESS' AND created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateTotal",
        SUM(amount) FILTER (WHERE transaction_status = 'SUCCESS' AND created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourTotal",
        transaction_status as "transactionStatus"
      FROM 
        tbl_payment_transactions 
      WHERE 
        created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES) GROUP BY transaction_status`;

    const totalCustomerAttemptQuery = `${this.getDateRange()}
        SELECT 
          COALESCE(COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)), 0) AS "lastMonthCount",
          COALESCE(COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)), 0) AS "currentMonthCount",
          COALESCE(COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)), 0) AS "currentDateCount",
          COALESCE(COUNT(DISTINCT customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)), 0) AS "lastHourCount"
        FROM 
          tbl_payment_transactions 
        WHERE 
          created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)`;

    const brandPackResult = await Database.rawQuery(brandPackQuery);
    const brandPackSummaryRecords = brandPackResult.rows as BrandPackResultSetDataType[];

    const totalCustomerAttemptResult = await Database.rawQuery(totalCustomerAttemptQuery);
    const totalCustomerAttemptToPurchase = totalCustomerAttemptResult.rows[0] as AllCountNumberType;

    const complimentaryPackQuery = `${this.getDateRange()}
      SELECT 
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount"
      FROM 
        tbl_customer_value_packs 
      WHERE 
        meta->>'isComplementary' = 'true' AND 
        created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES) GROUP BY transaction_status`;

    const complimentaryPackResult = await Database.rawQuery(complimentaryPackQuery);
    const complimentaryPackSummaryRecords = complimentaryPackResult.rows as BrandPackResultSetDataType[];

    const totalCustomerPurchased = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.SUCCESS],
      SummaryOpetationEnum.UNIQUE_COUNT,
    );
    const totalBrandPackPurchased = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.SUCCESS],
      SummaryOpetationEnum.COUNT,
    );
    const totalValuePackPurchased = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.SUCCESS],
      SummaryOpetationEnum.SUM,
    );
    const totalFailedPurchases = this.getTransactionSummary(
      brandPackSummaryRecords,
      FAILED_TRANSACTION_STATUSES,
      SummaryOpetationEnum.COUNT,
    );
    const failedPurchases = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.FAILED],
      SummaryOpetationEnum.COUNT,
    );
    const cancelPurchases = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.CANCEL],
      SummaryOpetationEnum.COUNT,
    );
    const pendingPurchases = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.PENDING],
      SummaryOpetationEnum.COUNT,
    );
    const refundPurchases = this.getTransactionSummary(
      brandPackSummaryRecords,
      [PaymentTransactionStatusEnum.REFUND],
      SummaryOpetationEnum.COUNT,
    );
    const totalComplimentaryBrandPack = this.getTransactionSummary(
      complimentaryPackSummaryRecords,
      [],
      SummaryOpetationEnum.COUNT,
    );

    return {
      totalCustomerAttemptToPurchase,
      totalCustomerPurchased,
      totalBrandPackPurchased,
      averageBrandPackPurchasedPerCustomer: this.getCalculatedCount(totalBrandPackPurchased, totalCustomerPurchased),
      totalFailedPurchases,
      failedPurchases,
      cancelPurchases,
      pendingPurchases,
      refundPurchases,
      failedSuccessRatio: this.calculateAndconvertToPercentage(failedPurchases, totalBrandPackPurchased),
      totalValuePackPurchased,
      averageBrandPackValue: this.getCalculatedCount(totalValuePackPurchased, totalBrandPackPurchased),
      totalComplimentaryBrandPack,
    };
  }

  public async getCredilioData(
    payload: GetFilterCustomerLeadRequestDataType,
  ): Promise<FilterCustomerLeadResponseType[]> {
    const filterCustomerLeadService = new GetFilterCustomerLeadsService();
    const credilioResponse = await filterCustomerLeadService.call(payload);
    return credilioResponse?.response?.data as FilterCustomerLeadResponseType[];
  }

  public async getCustomerApplicationCount(): Promise<CustomerApplicationCountDataType | void> {
    try {
      const payload: GetFilterCustomerLeadRequestDataType = {
        type: ReportTypeEnum.LEAD_CREATION,
      };

      const customerApplications = await this.getCredilioData(payload);

      const cardIssuedPayload: GetFilterCustomerLeadRequestDataType = {
        type: ReportTypeEnum.CARD_ISSUED_DATE,
      };

      const customerIssuedApplications = await this.getCredilioData(cardIssuedPayload);

      const notStartedApplications = customerApplications.filter((application) => !application.lenderId);
      const otherCreditCardSelectedApplications = customerApplications.filter(
        (application) => application.lenderId && application.lenderId !== LenderEnum.CREDILIO_GILD,
      );
      const totalOtherCreditCardIssuedApplication = customerIssuedApplications.filter(
        (application) => application.lenderId && application.lenderId !== LenderEnum.CREDILIO_GILD,
      );

      const totalSBMApplications = customerApplications.filter(
        (application) => application.lenderId === LenderEnum.CREDILIO_GILD,
      );

      const totalSBMIssuedApplication = customerIssuedApplications.filter(
        (application) => application.lenderId === LenderEnum.CREDILIO_GILD,
      );

      return {
        totalNovioApplicationCount: this.getSummary(customerApplications),
        totalCardNotSelectedApplicationCount: this.getSummary(notStartedApplications),
        totalOtherCreditCardSelectedApplicationCount: this.getSummary(otherCreditCardSelectedApplications),
        totalOtherCreditCardIssuedApplicationCount: this.getSummary(totalOtherCreditCardIssuedApplication),
        totalSBMApplicationsCount: this.getSummary(totalSBMApplications),
        totalSBMIssuedApplicationsCount: this.getSummary(totalSBMIssuedApplication),
      };
    } catch (error) {
      logger.error('Failed to fetch customer leads from credilio');
    }
  }

  public async getBrandPackDetails(option?: { unique?: boolean; sum?: boolean }): Promise<BrandPackSummaryDataType[]> {
    const uniq = option?.unique ? 'DISTINCT' : '';
    let groupBy = '';

    let selectStr = `COUNT(${uniq} customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
        COUNT(${uniq} customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
        COUNT(${uniq} customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
        COUNT(${uniq} customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount"`;

    if (option?.sum) {
      selectStr = `SUM(((m.meta->>'valuePack')::jsonb->'buyForAmount')::int) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
        SUM(((m.meta->>'valuePack')::jsonb->'buyForAmount')::int) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
        SUM(((m.meta->>'valuePack')::jsonb->'buyForAmount')::int) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
        SUM(((m.meta->>'valuePack')::jsonb->'buyForAmount')::int) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount"`;
    }

    if (!option?.sum && !option?.unique) {
      groupBy = `GROUP BY t1.value_pack_id, m.meta`;
      selectStr += `,t1.value_pack_id as "valuePackId", m.meta`;
    }

    const query = `${this.getDateRange()},
      META AS (
        SELECT DISTINCT ON (value_pack_id) value_pack_id, 
        meta
        FROM tbl_payment_transactions
      )
      SELECT 
        ${selectStr}
      FROM 
        tbl_payment_transactions t1 JOIN 
        META m ON t1.value_pack_id = m.value_pack_id
      WHERE 
        transaction_status = '${PaymentTransactionStatusEnum.SUCCESS}' and
        created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES) 
      ${groupBy}`;

    const brandPackResult = await Database.rawQuery(query);
    const brandPackSummaryRecords = brandPackResult.rows as BrandPackQueryResultDataType[];

    return brandPackSummaryRecords.map((data) => {
      const { lastMonthCount, currentMonthCount, currentDateCount, lastHourCount, valuePackId } = data;
      const meta = data.meta as PaymentTransactionMetaType;
      return {
        lastMonthCount,
        currentMonthCount,
        currentDateCount,
        lastHourCount,
        valuePackId,
        price: meta?.valuePack?.buyForAmount || 0,
        name: meta?.valuePack?.name || '',
        subBrands: meta?.valuePack?.valuePackOffers.map((valuePackOffer) => valuePackOffer.brand).join(', ') || '',
      };
    });
  }

  public async getComplementaryBrandPackDetails(): Promise<BrandPackSummaryDataType[]> {
    const query = `${this.getDateRange()},
      META AS (
        SELECT DISTINCT ON (value_pack_id) value_pack_id, 
        value_pack as meta
        FROM tbl_customer_value_packs
      )
      SELECT 
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT last_month_end FROM DATES)) AS "lastMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT current_month_start FROM DATES) AND (SELECT current_month_end FROM DATES)) AS "currentMonthCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT today_start FROM DATES) AND (SELECT today_end FROM DATES)) AS "currentDateCount",
        COUNT(customer_id) FILTER (WHERE created_at BETWEEN (SELECT last_hour_start FROM DATES) AND (SELECT last_hour_end FROM DATES)) AS "lastHourCount",
        cvp.value_pack_id as "valuePackId",
        m.meta
      FROM 
        tbl_customer_value_packs cvp JOIN 
        META m ON cvp.value_pack_id = m.value_pack_id
      WHERE 
        transaction_status = '${PaymentTransactionStatusEnum.SUCCESS}' AND cvp.meta->>'isComplementary' = 'true' AND
        created_at BETWEEN (SELECT last_month_start FROM DATES) AND (SELECT current_month_end FROM DATES) 
      GROUP BY cvp.value_pack_id, m.meta`;

    const brandPackResult = await Database.rawQuery(query);
    const brandPackSummaryRecords = brandPackResult.rows as BrandPackQueryResultDataType[];

    return brandPackSummaryRecords.map((data) => {
      const { lastMonthCount, currentMonthCount, currentDateCount, lastHourCount, valuePackId } = data;
      const meta = data.meta as ValuePackType;
      return {
        lastMonthCount,
        currentMonthCount,
        currentDateCount,
        lastHourCount,
        valuePackId,
        price: meta?.buyForAmount || 0,
        name: meta?.name || '',
        subBrands: meta?.valuePackOffers.map((valuePackOffer) => valuePackOffer.brand).join(', ') || '',
      };
    });
  }

  public async sendEmailReport(): Promise<void> {
    const file = `/tmp/novio_waterfall_report_${DateTime.now().toFormat('dd_LLL_yyyy')}.xlsx`;
    await this.prepareReport(file);
    const emailNotificationOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.CUSTOMER_KPI_REPORT,
      email: [
        'diptanu.ghosh@credilio.in',
        'vipin.joshi@credilio.in',
        'priyanka.maurya@credilio.in',
        'bhupen.patil@credilio.in',
        'tushar.pilania@credilio.in',
        'kartik.shanker@credilio.in',
        'sandeep@credilio.in',
        'rhea.dsouza@credilio.in',
        'monika.sriram@credilio.in',
        'amrita.jagtap@credilio.in',
        'bhavesh.sirsula@credilio.in',
        'awanti@credilio.in',
        'suraj.gaikwad@credilio.in',
        'samrat.chaudhary.ext@credilio.in',
        'akshay.suryavanshi@credilio.in',
        'akshay.solanki@credilio.in',
      ],
      params: { attachments: [file] },
    };
    await EmailQueue.sendInstant(emailNotificationOptions);
    await fs.promises.unlink(file);
  }

  public async prepareReport(file: string): Promise<void> {
    const options = {
      filename: file,
      useStyles: true,
      useSharedStrings: true,
    };
    const workbook = new Excel.stream.xlsx.WorkbookWriter(options);
    await this.prepareKPIReport(workbook);
    await this.prepareBrandReport(workbook);
    workbook.commit();
  }

  public async prepareKPIReport(workbook: Excel.stream.xlsx.WorkbookWriter): Promise<void> {
    const reportTime = DateTime.now().toLocal();
    const worksheet = workbook.addWorksheet('KPI Report', { properties: { defaultColWidth: 25 } });

    const visitedCustomerCount = await this.getVisitedCustomerCount();
    const brandPackCount = await this.getBrandPackCount();
    const customerApplicationCount = await this.getCustomerApplicationCount();

    const kpiReport: Record<string, AllCountType> = {
      visitedCustomerCount,
      ...brandPackCount,
      ...customerApplicationCount,
    };

    worksheet.columns = [
      { header: '' },
      { header: 'KPI' },
      { header: 'Last month report' },
      { header: 'Current MTD' },
      { header: `${reportTime.toFormat('MM/dd/yyyy')}` },
      { header: `${reportTime.minus({ hour: 1 }).toFormat('hha')} - ${reportTime.toFormat('hha')}` },
    ];

    for (const [key, rowName] of Object.entries(rowDataMapping)) {
      const data = kpiReport[key];
      worksheet.addRow([
        null,
        rowName,
        data?.lastMonthCount,
        data?.currentMonthCount,
        data?.currentDateCount,
        data?.lastHourCount,
      ]);
    }
    worksheet.getCell('A1').value = 'Module';
    worksheet.getCell('A2').value = 'Brand Packs';
    worksheet.getCell('A16').value = 'Apply for a Card';

    this.styleKPIReportSheet(worksheet);
    worksheet.commit();
  }

  public styleKPIReportSheet(worksheet: Excel.Worksheet): void {
    const columnHeader = ['A', 'B', 'C', 'D', 'E', 'F'];
    const firstColumnCells = ['A2', 'A16'];
    const indentColums = [17, 18, 20];

    columnHeader.forEach((cell) => {
      worksheet.getCell(`${cell}1`).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '78d5fa' },
      };

      worksheet.getCell(`${cell}1`).font = {
        size: 14,
        bold: true,
      };
    });

    worksheet.mergeCells('A2:A15');
    worksheet.mergeCells('A16:A21');

    const boldRows = [5, 12, 13, 15, 19, 21];

    firstColumnCells.forEach((cell) => {
      worksheet.getCell(cell).font = {
        size: 12,
        bold: true,
      };
      worksheet.getCell(cell).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    for (let index = 2; index <= 21; index++) {
      worksheet.getCell(`B${index}`).font = {
        size: 12,
      };

      if ((index >= 8 && index <= 11) || indentColums.includes(index)) {
        worksheet.getCell(`B${index}`).alignment = {
          indent: 1,
        };
      }

      if (index === 19 || index === 21) {
        worksheet.getCell(`B${index}`).alignment = {
          indent: 2,
        };
      }

      if (boldRows.includes(index)) {
        worksheet.getCell(`B${index}`).font = {
          bold: true,
        };
      }
    }

    for (let row = 1; row <= 21; row++) {
      columnHeader.forEach((column) => {
        worksheet.getCell(`${column}${row}`).border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    }
  }

  public async prepareBrandReport(workbook: Excel.stream.xlsx.WorkbookWriter): Promise<void> {
    const reportTime = DateTime.now().toLocal();
    const worksheet = workbook.addWorksheet('Brand Pack Details', { properties: { defaultColWidth: 25 } });

    const transactionBrandPackSummary = await this.getBrandPackDetails();
    const complimentaryBrandPackSummary = await this.getComplementaryBrandPackDetails();

    const totalUserPurchasedCount = await this.getBrandPackDetails({ unique: true });
    const totalValuePackPurchasedCount = await this.getBrandPackDetails({ sum: true });

    worksheet.columns = [
      { header: 'Packs purchased' },
      { header: 'Object ID' },
      { header: 'Pack Price' },
      { header: 'Sub brands' },
      { header: 'Last Month Report' },
      { header: 'Current MTD' },
      { header: `${reportTime.toFormat('MM/dd/yyyy')}` },
      { header: `${reportTime.minus({ hour: 1 }).toFormat('hha')} - ${reportTime.toFormat('hha')}` },
    ];

    for (const [, data] of Object.entries(transactionBrandPackSummary)) {
      worksheet.addRow([
        data.name,
        data.valuePackId,
        data.price,
        data.subBrands,
        data.lastMonthCount,
        data.currentMonthCount,
        data.currentDateCount,
        data.lastHourCount,
      ]);
    }

    worksheet.addRow([]);

    for (const [, data] of Object.entries(totalUserPurchasedCount)) {
      worksheet.addRow([
        'No. of Users purchased',
        '',
        '',
        '',
        data.lastMonthCount,
        data.currentMonthCount,
        data.currentDateCount,
        data.lastHourCount,
      ]);
    }
    for (const [, data] of Object.entries(totalValuePackPurchasedCount)) {
      worksheet.addRow([
        'Total Value of packs purchased',
        '',
        '',
        '',
        data.lastMonthCount,
        data.currentMonthCount,
        data.currentDateCount,
        data.lastHourCount,
      ]);
    }

    worksheet.addRow([]);

    worksheet.addRow(['Complementary Brand Pack', '', '', '', '', '', '', '']);

    for (const [, data] of Object.entries(complimentaryBrandPackSummary)) {
      worksheet.addRow([
        data.name,
        data.valuePackId,
        data.price,
        data.subBrands,
        data.lastMonthCount,
        data.currentMonthCount,
        data.currentDateCount,
        data.lastHourCount,
      ]);
    }

    this.styleBrandReportSheet(worksheet);
    worksheet.commit();
  }

  public styleBrandReportSheet(worksheet: Excel.Worksheet): void {
    const boldCells = ['No. of Users purchased', 'Total Value of packs purchased'];

    const columnHeader = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    columnHeader.forEach((cell) => {
      worksheet.getCell(`${cell}1`).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '78d5fa' },
      };

      worksheet.getCell(`${cell}1`).font = {
        size: 14,
        bold: true,
      };
    });

    worksheet.eachRow(function (row) {
      row.eachCell(function (cell) {
        if (boldCells.includes(cell.text)) {
          cell.font = {
            bold: true,
          };
        }

        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    });
  }
}
