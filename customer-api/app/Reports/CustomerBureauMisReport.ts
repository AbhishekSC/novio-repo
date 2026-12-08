import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import { CountType } from 'Contracts/types/Core';
import _ from 'lodash';
import { DateTime } from 'luxon';
import BureauReportService from 'App/Services/BureauReportService';
import { AccountStatusEnum, BureauRatingEnum, BureauReportAccountTypeEnum } from 'Contracts/enums/Bureau';
import { BureauReportAccountType } from 'Contracts/constants/bureau';
import { Transform as json2csvTransform } from 'json2csv';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';
import os from 'os';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { Logger } from '@poppinss/cliui/build/src/Logger';

type GetBureauDataType = {
  report: BureauReportDataType;
  customerId: number;
  mobile: number;
  fetchDate: string;
  code: string;
  credilioLeadId: string;
  createdAt: string;
};

type BureauReportType = {
  'Customer ID': string;
  'Lead ID': string;
  Code: string;
  'Report Issued Date': string;
  'Bureau Score Card': string;
  'Bureau Score Value': string;
  'Bureau Vintage Value': string;
  'Max Days Past Due (3 months) Value': string;
  'Max Days Past Due (6 months) Value': string;
  'Max Days Past Due (12 months) Value': string;
  'Max Days Past Due (24 months) Value': string;
  'Overdue Amount (3 months)': string;
  'Overdue Amount (6 months)': string;
  'Overdue Amount (12 months)': string;
  'Overdue Amount (24 months)': string;
  'Settlement Amount Allowed': string;
  'Bad Payment ratings(Payment Ratings >3)': string;
  'Bad Asset classification(Asset Classification - B,D,M & L)': string;
  'Total No. of Accounts': string;
  'Total Active accounts': string;
  'Total closed accounts': string;
  'SF_WO_WD_Settled accounts': string;
  'Credit Card Limit': string;
  'Total Current balance amount': string;
  'Total Active Current balance amount': string;
  'Total Closed Current balance amount': string;
  'Total SF_WO_WD_Settled amount': string;
  'Last 7 days credit enquiries': string;
  'Last 30 days credit enquiries': string;
  'Last 90 days credit enquiries': string;
  'Last 180 days credit enquiries': string;
  'DPD months_last 6 months': string;
  'DPD months_last 12 months': string;
  'DPD months_last 24 months': string;
  'Active account type': string;
  'Active Lenders': string;
  'Closed account type': string;
  'Closed lenders': string;
  'Other Account type': string;
  'Other account_Status': string;
  'Other account _Lenders': string;
  'Total One Month Enquiries Count': string;
  'Total Three Months Enquiries Count': string;
  'Total Six Months Enquiries Count': string;
};

const customerCreditCardBureauReportFields = [
  'Customer ID',
  'Lead ID',
  'Code',
  'Report Issued Date',
  'Bureau Score Card',
  'Bureau Score Value',
  'Bureau Vintage Value',
  'Max Days Past Due (3 months) Value',
  'Max Days Past Due (6 months) Value',
  'Max Days Past Due (12 months) Value',
  'Max Days Past Due (24 months) Value',
  'Overdue Amount (3 months)',
  'Overdue Amount (6 months)',
  'Overdue Amount (12 months)',
  'Overdue Amount (24 months)',
  'Settlement Amount Allowed',
  'Bad Payment ratings(Payment Ratings >3)',
  'Bad Asset classification(Asset Classification - B,D,M & L)',
  'Total No. of Accounts',
  'Total Active accounts',
  'Total closed accounts',
  'SF_WO_WD_Settled accounts',
  'Credit Card Limit',
  'Total Current balance amount',
  'Total Active Current balance amount',
  'Total Closed Current balance amount',
  'Total SF_WO_WD_Settled amount',
  'Last 7 days credit enquiries',
  'Last 30 days credit enquiries',
  'Last 90 days credit enquiries',
  'Last 180 days credit enquiries',
  'DPD months_last 6 months',
  'DPD months_last 12 months',
  'DPD months_last 24 months',
  'Active account type',
  'Active Lenders',
  'Closed account type',
  'Closed lenders',
  'Other Account type',
  'Other account_Status',
  'Other account _Lenders',
  'Total One Month Enquiries Count',
  'Total Three Months Enquiries Count',
  'Total Six Months Enquiries Count',
];

export default class CustomerBureauMisReport {
  private logger = new Logger();

  public async generateCustomerBureauReport(startDate: string, endDate: string): Promise<string> {
    const batchSize = 100;
    const ccReadableStream = new Readable({
      objectMode: true,
      read(): void {
        /** */
      },
    });
    const ccReportFile = fs.createWriteStream(
      path.join(os.tmpdir(), `novio_customer_cc_bureau_report_${Date.now()}.csv`),
      {
        flags: 'w',
        highWaterMark: 1024 * 1024,
      },
    );

    const [{ count }] = (await this.getData(startDate, endDate, { countOnly: true })) as CountType[];

    if (count === 0) {
      const ccJson2csv = new json2csvTransform(
        { fields: customerCreditCardBureauReportFields },
        { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
      );
      ccReadableStream.pipe(ccJson2csv).pipe(ccReportFile);
    }

    if (!count) {
      this.logger.info('No Records Found!');
      ccReportFile.close();
      return ccReportFile.path as string;
    }
    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;

      const logs = await this.getData(startDate, endDate, { batchSize, offset });
      for (const [j, bureauData] of logs.entries()) {
        const data = this.processData(bureauData as GetBureauDataType);
        if (j === 0 && i === 0) {
          const ccJson2csv = new json2csvTransform(
            { fields: Object.keys(data) },
            { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
          );
          ccReadableStream.pipe(ccJson2csv).pipe(ccReportFile);
        }
        ccReadableStream.push(data);
        this.logger.logUpdate(`Inserted CC Lead ${Utils.getProgressBar(i * batchSize + j + 1, count)}`);
      }
    }
    ccReportFile.close();
    return ccReportFile.path as string;
  }

  public processData(data: GetBureauDataType): BureauReportType {
    const report = data.report;
    let vintageMonths;
    let score;
    if (report) {
      score = `${report.score}`;
      vintageMonths = data.report ? BureauReportService.fetchVintageMonths(report) : null;
    }

    const creditCardAccounts = BureauReportService.filterBureauAccounts({
      accountDetails: data.report?.accountDetails,
      accountStatus: AccountStatusEnum.ACTIVE,
      accountType: BureauReportAccountType[BureauReportAccountTypeEnum.CREDIT_CARD],
    });

    const purchaseDateTime = DateTime.fromJSDate(data.fetchDate as unknown as Date);
    const fetchDate = purchaseDateTime.toFormat('yyyy-MM-dd') as string;

    const maxCreditAccount = _.maxBy(creditCardAccounts, (account) => Number.parseInt(account?.creditCardLimit));
    let range = BureauRatingEnum.NEW_TO_CREDIT;
    if (report?.score) {
      range = report.rating;
    }
    const bureauDpdAndAccountData = this.getBureauAccountDetails(report);
    return {
      'Customer ID': data.customerId ? `#${data.customerId}` : '',
      'Lead ID': data.credilioLeadId ? `#${data.credilioLeadId}` : '',
      Code: data.code ?? '',
      'Report Issued Date': fetchDate || '',
      'Bureau Score Card': range,
      'Bureau Score Value': score ?? '',
      'Bureau Vintage Value': `${vintageMonths ?? ''}`,
      'Max Days Past Due (3 months) Value': data.report?.maxDpdDaysInThreeMonths
        ? `${data.report?.maxDpdDaysInThreeMonths}`
        : 'NA',
      'Max Days Past Due (6 months) Value': data.report?.maxDpdDaysInSixMonths
        ? `${data.report?.maxDpdDaysInSixMonths}`
        : 'NA',
      'Max Days Past Due (12 months) Value': data.report?.maxDpdDaysInTwelveMonths
        ? `${data.report?.maxDpdDaysInTwelveMonths}`
        : 'NA',
      'Max Days Past Due (24 months) Value': data.report?.maxDpdDaysInTwentyFourMonths
        ? `${data.report?.maxDpdDaysInTwentyFourMonths}`
        : 'NA',
      'Overdue Amount (3 months)': `${data.report?.overdueAmountInThreeMonths ?? ''}`,
      'Overdue Amount (6 months)': `${data.report?.overdueAmountInSixMonths ?? ''}`,
      'Overdue Amount (12 months)': `${data.report?.overdueAmountInTwelveMonths ?? ''}`,
      'Overdue Amount (24 months)': `${data.report?.overdueAmountInTwentyFourMonths ?? ''}`,
      'Settlement Amount Allowed': data.report?.doesCustomerHasBadSettlementAmount ? 'Yes' : 'No',
      'Bad Payment ratings(Payment Ratings >3)': data.report?.doesCustomerHasBadPaymentRating ? 'Yes' : 'No',
      'Bad Asset classification(Asset Classification - B,D,M & L)': data.report?.doesCustomerHasBadAssetClassification
        ? 'Yes'
        : 'No',
      'Total No. of Accounts': `${data.report?.totalAccountsCount ?? ''}`,
      'Total Active accounts': `${data.report?.totalActiveAccountsCount ?? ''}`,
      'Total closed accounts': `${data.report?.totalInActiveAccountsCount ?? ''}`,
      'SF_WO_WD_Settled accounts': `${data.report?.settledAccountsCount ?? ''}`,
      'Credit Card Limit': maxCreditAccount?.creditCardLimit || '',
      'Total Current balance amount': data.report?.totalOutstanding || '',
      'Total Active Current balance amount': `${bureauDpdAndAccountData.totalActiveCurrentBalanceAmount ?? ''}`,
      'Total Closed Current balance amount': `${bureauDpdAndAccountData.totalClosedCurrentBalanceAmount ?? ''}`,
      'Total SF_WO_WD_Settled amount': data.report?.settledAmount || '',
      'Last 7 days credit enquiries': `${data.report?.creditEnquires?.last7Days ?? ''}`,
      'Last 30 days credit enquiries': `${data.report?.creditEnquires?.last30Days ?? ''}`,
      'Last 90 days credit enquiries': `${data.report?.creditEnquires?.last90Days ?? ''}`,
      'Last 180 days credit enquiries': `${data.report?.creditEnquires?.last180Days ?? ''}`,
      'DPD months_last 6 months': `${bureauDpdAndAccountData.dpdMonthsIn6Months ?? ''}`,
      'DPD months_last 12 months': `${bureauDpdAndAccountData.dpdMonthsIn12Months ?? ''}`,
      'DPD months_last 24 months': `${bureauDpdAndAccountData.dpdMonthsIn24Months ?? ''}`,
      'Active account type': bureauDpdAndAccountData.activeAccountType,
      'Active Lenders': bureauDpdAndAccountData.activeLenders,
      'Closed account type': bureauDpdAndAccountData.closedAccountTypes,
      'Closed lenders': bureauDpdAndAccountData.closedAccountLenders,
      'Other Account type': bureauDpdAndAccountData.otherAccountType,
      'Other account_Status': bureauDpdAndAccountData.otherAccountStatus,
      'Other account _Lenders': bureauDpdAndAccountData.otherAccountLenders,
      'Total One Month Enquiries Count': `${bureauDpdAndAccountData.totalOneMonthEnquiriesCount ?? ''}`,
      'Total Three Months Enquiries Count': `${bureauDpdAndAccountData.totalThreeMonthsEnquiriesCount ?? ''}`,
      'Total Six Months Enquiries Count': `${bureauDpdAndAccountData.totalSixMonthsEnquiriesCount ?? ''}`,
    };
  }

  public async getData(
    fromDate: string,
    toDate: string,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CountType[] | GetBureauDataType[]> {
    const baseQuery = BureauReport.query()
      .leftJoin(Mobile.table, Mobile.queryColumn('customerId'), BureauReport.queryColumn('customerId'))
      .leftJoin(Customer.table, BureauReport.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(
        SbmCustomerDetail.table,
        BureauReport.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .andWhereBetween(BureauReport.queryColumn('createdAt'), [fromDate, toDate]);
    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count(BureauReport.queryColumn('id'))
      : baseQuery
          .pojo<GetBureauDataType>()
          .select([
            `${BureauReport.queryColumn('report')} as report`,
            `${BureauReport.queryColumn('customerId')} AS customerId`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
            `${Customer.queryColumn('netMonthlySalary')} AS netMonthlySalary`,
            `${Customer.queryColumn('birthDate')} AS birthDate`,
            `${Customer.queryColumn('pincode')} AS pincode`,
            `${Customer.queryColumn('employmentType')} AS employmentType`,
            `${BureauReport.queryColumn('fetchDate')} as fetchDate`,
            `${BureauReport.queryColumn('createdAt')} as createdAt`,
            `${Customer.queryColumn('code')} AS code`,
            `${SbmCustomerDetail.queryColumn('credilioLeadId')} AS credilioLeadId`,
          ])
          .orderBy(`${BureauReport.queryColumn('createdAt')}`, 'desc');
  }

  public getBureauAccountDetails(bureauReport: BureauReportDataType | undefined): {
    totalActiveCurrentBalanceAmount: number;
    totalClosedCurrentBalanceAmount: number;
    activeAccountType: string;
    activeLenders: string;
    closedAccountTypes: string;
    closedAccountLenders: string;
    otherAccountType: string;
    otherAccountStatus: string;
    otherAccountLenders: string;
    dpdMonthsIn6Months: number;
    dpdMonthsIn12Months: number;
    dpdMonthsIn24Months: number;
    totalOneMonthEnquiriesCount: number;
    totalThreeMonthsEnquiriesCount: number;
    totalSixMonthsEnquiriesCount: number;
  } {
    let totalActiveCurrentBalanceAmount = 0;
    let totalClosedCurrentBalanceAmount = 0;
    const activeAccountType: string[] = [];
    const activeLenders: string[] = [];
    const closedAccountTypes: string[] = [];
    const closedAccountLenders: string[] = [];
    const otherAccountType: string[] = [];
    const otherAccountStatus: string[] = [];
    const otherAccountLenders: string[] = [];
    const dpdMonthsIn6Months = new Set();
    const dpdMonthsIn12Months = new Set();
    const dpdMonthsIn24Months = new Set();

    if (!bureauReport || Utils.isEmptyObject(bureauReport)) {
      return {
        totalActiveCurrentBalanceAmount,
        totalClosedCurrentBalanceAmount,
        activeAccountType: '',
        activeLenders: '',
        closedAccountTypes: '',
        closedAccountLenders: '',
        otherAccountType: '',
        otherAccountStatus: '',
        otherAccountLenders: '',
        dpdMonthsIn6Months: 0,
        dpdMonthsIn12Months: 0,
        dpdMonthsIn24Months: 0,
        totalOneMonthEnquiriesCount: 0,
        totalThreeMonthsEnquiriesCount: 0,
        totalSixMonthsEnquiriesCount: 0,
      };
    }

    const { accountDetails, lastUpdatedDate } = bureauReport;

    let bureauLastUpdatedDate = DateTime.fromISO(lastUpdatedDate);
    if (!bureauLastUpdatedDate.isValid) {
      bureauLastUpdatedDate = DateTime.now();
    }

    for (const account of accountDetails) {
      if (account?.accountStatus?.toLowerCase() === 'active') {
        const currentBalance = account.usedBalance;
        totalActiveCurrentBalanceAmount += Number.isNaN(currentBalance) ? 0 : currentBalance;

        activeAccountType.push(account.accountType);

        activeLenders.push(account.bankName);
      } else if (account?.accountStatus?.toLowerCase() === 'closed') {
        const currentBalance = account.usedBalance;
        totalClosedCurrentBalanceAmount += Number.isNaN(currentBalance) ? 0 : currentBalance;

        closedAccountTypes.push(account.accountType);

        closedAccountLenders.push(account.bankName);
      } else {
        otherAccountType.push(account.accountType);

        otherAccountStatus.push(account.accountStatus);

        otherAccountLenders.push(account.bankName);
      }
      if (account.daysPastDue && account.daysPastDue?.length) {
        for (const dpd of account.daysPastDue) {
          if (Number(dpd.days) > 0 && Number(account.overdueAmount) > 1000) {
            const dateToCompareFrom = `${dpd.year}-${dpd.month}-01`;
            const months = Math.floor(
              bureauLastUpdatedDate.diff(DateTime.fromFormat(dateToCompareFrom, 'yyyy-MM-dd'), 'month').months,
            );
            if (months < 6) {
              dpdMonthsIn6Months.add(dateToCompareFrom);
            }
            if (months < 12) {
              dpdMonthsIn12Months.add(dateToCompareFrom);
            }
            if (months < 24) {
              dpdMonthsIn24Months.add(dateToCompareFrom);
            }
          }
        }
      }
    }

    const totalOneMonthEnquiriesCount =
      Number(bureauReport.creditEnquires?.last30Days ?? 0) + Number(bureauReport.nonCreditEnquires?.last30Days ?? 0);

    const totalThreeMonthsEnquiriesCount =
      Number(bureauReport.creditEnquires?.last90Days ?? 0) + Number(bureauReport.nonCreditEnquires?.last90Days ?? 0);

    const totalSixMonthsEnquiriesCount =
      Number(bureauReport.creditEnquires?.last180Days ?? 0) + Number(bureauReport.nonCreditEnquires?.last180Days ?? 0);

    return {
      totalActiveCurrentBalanceAmount,
      totalClosedCurrentBalanceAmount,
      activeAccountType: activeAccountType.join(','),
      activeLenders: activeLenders.join(','),
      closedAccountTypes: closedAccountTypes.join(','),
      closedAccountLenders: closedAccountLenders.join(','),
      otherAccountType: otherAccountType.join(','),
      otherAccountStatus: otherAccountStatus.join(','),
      otherAccountLenders: otherAccountLenders.join(','),
      dpdMonthsIn6Months: dpdMonthsIn6Months.size,
      dpdMonthsIn12Months: dpdMonthsIn12Months.size,
      dpdMonthsIn24Months: dpdMonthsIn24Months.size,
      totalOneMonthEnquiriesCount: totalOneMonthEnquiriesCount || 0,
      totalThreeMonthsEnquiriesCount: totalThreeMonthsEnquiriesCount || 0,
      totalSixMonthsEnquiriesCount: totalSixMonthsEnquiriesCount || 0,
    };
  }
}
