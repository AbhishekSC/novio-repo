import UnProcessableException from 'App/Exceptions/UnProcessableException';
import CredilioApi from 'App/Libraries/CredilioApi';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import { BureauReportAccountType, getBureauReportIntervalCondition } from 'Contracts/constants/bureau';
import {
  AccountStatusEnum,
  BureauRatingEnum,
  BureauReportAccountTypeEnum,
  BureauReportTypeEnum,
} from 'Contracts/enums/Bureau';
import { LenderEnum } from 'Contracts/enums/Lender';
import { NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';
import { NoRecommendationTilesColorEnum, NotEligibleDetailsTypeEnum } from 'Contracts/enums/ScreenView';
import {
  BureauRatingDetailsType,
  BureauReportAccountDetailsType,
  BureauReportDataType,
  InsightsType,
} from 'Contracts/types/Bureau';
import _ from 'lodash';
import { DateTime } from 'luxon';

type NotEligibleReasonDataType = {
  type: NotEligibleDetailsTypeEnum;
  color: NoRecommendationTilesColorEnum;
  label?: string;
  value?: string;
};

export type NoRecommendationDetailsDataType = {
  creditScoreFlag: string;
  creditHistoryFlag: string;
  locationCheckFlag: string;
  incomeStatusFlag: string;
  creditUtilizationFlag: string;
  missedPaymentFlag: string;
  score: number;
};

class BureauReportService {
  public async getByCustomerId(customerId: number): Promise<BureauReport | null> {
    return BureauReport.findOneBy({ customerId });
  }

  public getBureauRatingByScore({
    bureauReport,
    score,
  }: {
    bureauReport?: BureauReportDataType;
    score?: number;
  }): BureauRatingEnum {
    if (!bureauReport && !score) {
      return BureauRatingEnum.NEW_TO_CREDIT;
    }
    score = score || bureauReport?.score;

    const bureauBandDetails = this.getBureauBandDetails();
    const range = (Object.keys(bureauBandDetails) as BureauRatingEnum[]).find(
      (key) => bureauBandDetails[key].min <= (score as number) && bureauBandDetails[key].max >= (score as number),
    );

    return range || BureauRatingEnum.NEW_TO_CREDIT;
  }

  public getScoreRangeColor({ bureauReport, range }: { bureauReport?: BureauReportDataType; range?: string }): string {
    if (!bureauReport && !range) {
      throw new UnProcessableException('Please provide a valid input');
    }

    const bureauBands = this.getBureauBandDetails();

    if (bureauReport) {
      range = bureauReport.rating;
    }

    if (!range || !this.checkIfValidBureauBandRange(range)) {
      return '';
    }

    return bureauBands[range as BureauRatingEnum]?.color;
  }

  public getFirstOpenedAccount(bureauReport: BureauReportDataType): BureauReportAccountDetailsType | undefined {
    const accounts = bureauReport.accountDetails;

    let oldestReportedAccount: BureauReportAccountDetailsType | undefined;

    for (const account of accounts) {
      const currentAccountDateOpened = DateTime.fromISO(account.dateOpened).isValid
        ? DateTime.fromISO(account.dateOpened)
        : undefined;

      const currentAccountIsOldestAccount =
        currentAccountDateOpened &&
        (!oldestReportedAccount || currentAccountDateOpened < DateTime.fromISO(oldestReportedAccount.dateOpened));

      if (currentAccountIsOldestAccount) {
        oldestReportedAccount = account;
      }
    }
    return oldestReportedAccount;
  }

  public getLatestReportedAccount(bureauReport: BureauReportDataType): BureauReportAccountDetailsType | undefined {
    const accounts = bureauReport.accountDetails;

    let latestReportedAccount: BureauReportAccountDetailsType | undefined;

    for (const account of accounts) {
      const currentAccountDateReported = DateTime.fromISO(account.dateReported).isValid
        ? DateTime.fromISO(account.dateReported)
        : undefined;

      const currentAccountIsLastReported =
        currentAccountDateReported &&
        (!latestReportedAccount || currentAccountDateReported > DateTime.fromISO(latestReportedAccount.dateReported));

      if (currentAccountIsLastReported) {
        latestReportedAccount = account;
      }
    }
    return latestReportedAccount;
  }

  public getOnTimePaymentPercent(bureauReport: BureauReportDataType): { data: number; value: string; range: string } {
    const data = bureauReport.totalOnTimePaymentPercentage;
    if (!bureauReport.score || !bureauReport.accountDetails?.length || !data) {
      return { data: 0, value: '0 %', range: 'Poor' };
    }

    // When % < 75
    let range = 'Poor';

    if (data >= 75 && data < 85) {
      range = 'Fair';
    } else if (data >= 85 && data < 98) {
      range = 'Good';
    } else if (data >= 98) {
      range = 'Excellent';
    }

    return { data, value: `${data} %`, range };
  }

  public calculateCreditCardUtilizationPercent(bureauReport: BureauReportDataType): {
    data: number;
    value: string;
    range: string;
  } {
    // When % > 49
    let range = 'Poor';

    const data = bureauReport.totalCreditCardUtilization;

    if (!data) {
      return { data: 0, value: `0 %`, range };
    }

    if (data < 50 && data >= 30) {
      range = 'Fair';
    } else if (data < 30 && data >= 10) {
      range = 'Good';
    } else if (data < 10) {
      range = 'Excellent';
    }

    return { data, value: `${data} %`, range };
  }

  public getCreditAge(bureauReport: BureauReportDataType): {
    data: { years: number; months: number; days: number };
    value: string;
    range: string;
  } {
    // When age is less than a year
    let range = 'Poor';

    const data = bureauReport.creditAge;

    if (!data) {
      return { data: data, value: 'year', range };
    }

    if (data.years >= 1 && data.years < 3) {
      range = 'Fair';
    } else if (data.years >= 3 && data.years < 5) {
      range = 'Good';
    } else if (data.years >= 5) {
      range = 'Excellent';
    }
    let yearsValue = 'NA';
    if (data.years) {
      yearsValue = `${data.years} ${data.years <= 1 ? 'year' : 'years'}`;
    }

    return { data: data, value: yearsValue, range };
  }

  public getAccountCount(bureauReport: BureauReportDataType): { data: number; value: number; range: string } {
    const data = Number.isNaN(Number(bureauReport.totalAccountsCount)) ? 0 : Number(bureauReport.totalAccountsCount);
    // When there are 0 accounts, possibly NTC
    let range = 'Poor';

    if (data >= 1 && data < 3) {
      range = 'Fair';
    } else if (data >= 3 && data < 5) {
      range = 'Good';
    } else if (data >= 5) {
      range = 'Excellent';
    }

    return { data, value: data, range };
  }

  public getCreditEnquires(
    bureauReport: BureauReportDataType,
    duration: 7 | 30 | 90 | 180,
  ): { data: number; value: number; range: string } {
    let data = 0;
    switch (duration) {
      case 30:
        data = bureauReport?.creditEnquires?.last30Days || 0;

        let range = 'Poor';
        if (data <= 5 && data > 3) {
          range = 'Fair';
        } else if (data <= 3 && data > 1) {
          range = 'Good';
        } else if (data <= 1) {
          range = 'Excellent';
        }

        return { data, value: data, range };
      case 90:
        data = bureauReport?.creditEnquires?.last90Days || 0;
        break;
      case 180:
        data = bureauReport?.creditEnquires?.last180Days || 0;
        break;
      default:
        data = bureauReport?.creditEnquires?.last7Days || 0;
    }

    return { data, value: data, range: '' };
  }

  public filterBureauAccounts({
    accountDetails,
    accountStatus,
    accountType,
  }: {
    accountDetails?: BureauReportAccountDetailsType[];
    accountStatus: string;
    accountType?: string;
  }): BureauReportAccountDetailsType[] {
    return (
      accountDetails?.filter(
        (account) =>
          _.lowerCase(account.accountStatus) === _.lowerCase(accountStatus) &&
          (accountType ? _.lowerCase(account.accountType) === _.lowerCase(accountType) : true),
      ) ?? []
    );
  }

  public checkIfValidBureauBandRange(range: string): boolean {
    return Object.keys(BureauRatingEnum).includes(range);
  }

  public getBureauBandDetails(): BureauRatingDetailsType {
    return {
      [BureauRatingEnum.VERY_POOR]: {
        min: 300,
        max: 499,
        color: 'E90082',
        description: 'Focus on credit repair with on-time payments, limited credit usage, and debt reduction.',
        descriptionColor: 'FB8C00',
        insights: [
          {
            icon: '',
            title: '',
            body: 'Get a secured credit card',
          },
          {
            icon: '',
            title: '',
            body: 'Make timely payments',
          },
          {
            icon: '',
            title: '',
            body: 'Pay more than the minimum amount',
          },
        ],
      },
      [BureauRatingEnum.POOR]: {
        min: 500,
        max: 649,
        color: 'BF0086',
        description: 'Limit credit usage to below 30% to show responsible spending habits.',
        descriptionColor: 'FB8C00',
        insights: [
          {
            icon: '',
            title: '',
            body: 'Get a secured credit card',
          },
          {
            icon: '',
            title: '',
            body: 'Make timely payments',
          },
          {
            icon: '',
            title: '',
            body: 'Pay more than the minimum amount',
          },
        ],
      },
      [BureauRatingEnum.FAIR]: {
        min: 650,
        max: 699,
        color: '7B167E',
        description: 'Demonstrate creditworthiness by paying all bills on time, even the small ones.',
        descriptionColor: 'FB8C00',
        insights: [
          {
            icon: '',
            title: '',
            body: 'Get another credit card',
          },
          {
            icon: '',
            title: '',
            body: 'Utilize credit efficiently with a buffer of 30%',
          },
          {
            icon: '',
            title: '',
            body: 'Continue making timely payments',
          },
        ],
      },
      [BureauRatingEnum.GOOD]: {
        min: 700,
        max: 800,
        color: '006FBC',
        description: 'Strive for excellence with consistent on-time payments and low credit utilization.',
        descriptionColor: 'FB8C00',
        insights: [
          {
            icon: '',
            title: '',
            body: 'You can access best of the Credit Cards',
          },
          {
            icon: '',
            title: '',
            body: 'Continue to make timely payments',
          },
          {
            icon: '',
            title: '',
            body: 'Consider applying for a home loan to boost your credit score',
          },
        ],
      },
      [BureauRatingEnum.EXCELLENT]: {
        min: 801,
        max: 900,
        color: '004694',
        description:
          'Maintain your excellent score with timely payments, low credit utilization, and limited new accounts.',
        descriptionColor: 'FB8C00',
        insights: [
          {
            icon: '',
            title: '',
            body: 'You can access best of the Credit Cards',
          },
          {
            icon: '',
            title: '',
            body: 'Continue to make timely payments',
          },
          {
            icon: '',
            title: '',
            body: 'Consider applying for a home loan to boost your credit score',
          },
        ],
      },
      [BureauRatingEnum.NEW_TO_CREDIT]: {
        min: -Infinity,
        max: 299,
        color: 'E90082',
        description: 'New to credit',
        descriptionColor: '4DDEA9',
        insights: [],
      },
    };
  }

  public getBureauBandInsights(range: string): InsightsType {
    const bureauBands = this.getBureauBandDetails();

    if (!this.checkIfValidBureauBandRange(range)) {
      return [];
    }

    return bureauBands[range as BureauRatingEnum]?.insights;
  }

  public async getBureauReportDuringInterval(customerId: number): Promise<BureauReport | null> {
    return BureauReport.query().where({ customerId }).andWhereRaw(getBureauReportIntervalCondition()).first();
  }

  public checkRefreshReportEligibility(bureauReport: BureauReport): boolean {
    const { refreshDate } = bureauReport;

    const refreshDateDiffInDays = Math.abs(refreshDate.diffNow('days').days);

    if (refreshDateDiffInDays <= 30) {
      return false;
    }
    return true;
  }

  public fetchVintageMonths(bureauReport: BureauReportDataType): number | null {
    if (!bureauReport.minimumVintageDate) {
      return null;
    }
    const currentDate = DateTime.now();
    const minimumVintageDate = DateTime.fromISO(bureauReport.minimumVintageDate);
    const vintageMonthDifference = currentDate.diff(minimumVintageDate, ['months']).toObject();
    return vintageMonthDifference?.months ? Math.floor(vintageMonthDifference.months) : null;
  }

  public getBureauScoreCategory(score: number): NotEligibleReasonDataType {
    let color: NoRecommendationTilesColorEnum;
    let label: string | undefined;
    if (score >= 750) {
      color = NoRecommendationTilesColorEnum.GREEN;
    } else if (score > 650 && score < 750) {
      color = NoRecommendationTilesColorEnum.ORANGE;
      label = 'Moderate';
    } else {
      color = NoRecommendationTilesColorEnum.RED;
      label = 'Low';
    }
    return { type: NotEligibleDetailsTypeEnum.CREDIT_SCORE, color, label, value: String(score) };
  }

  public getCreditUtilizationCategory({ report }: { report: BureauReportDataType }): NotEligibleReasonDataType {
    const creditCardAccounts = this.filterBureauAccounts({
      accountDetails: report?.accountDetails,
      accountStatus: AccountStatusEnum.ACTIVE,
      accountType: BureauReportAccountType[BureauReportAccountTypeEnum.CREDIT_CARD],
    });

    let currentBalanceTotal = 0;
    let creditLimitTotal = 0;

    let color: NoRecommendationTilesColorEnum;
    let label: string | undefined;

    for (const account of creditCardAccounts) {
      const currentBalance = account.usedBalance || 0;
      const creditCardLimit = Number(account.creditCardLimit || 0);

      const currentBalanceIsAdequate = account.usedBalance && !Number.isNaN(currentBalance);
      const creditLimitIsAdequate = account.creditCardLimit && !Number.isNaN(creditCardLimit);

      if (currentBalanceIsAdequate && creditLimitIsAdequate) {
        currentBalanceTotal += currentBalance;
        creditLimitTotal += creditCardLimit;
      }
    }

    const creditUtilization = creditLimitTotal ? Math.floor((currentBalanceTotal / creditLimitTotal) * 100) : 0;
    if (creditUtilization > 30) {
      color = NoRecommendationTilesColorEnum.RED;
      label = 'High';
    } else if (creditUtilization >= 11 && creditUtilization <= 30) {
      color = NoRecommendationTilesColorEnum.ORANGE;
      label = 'Moderate';
    } else {
      color = NoRecommendationTilesColorEnum.GREEN;
    }

    return {
      type: NotEligibleDetailsTypeEnum.CREDIT_UTILIZATION,
      color,
      label,
      value: `${creditUtilization}%`,
    };
  }

  public getIncomeCategory({
    netMonthlySalary,
    annualIncome,
  }: {
    netMonthlySalary?: number;
    annualIncome?: number;
  }): NotEligibleReasonDataType {
    let color: NoRecommendationTilesColorEnum;
    let label: string | undefined;
    let value: string | undefined;

    const salary = netMonthlySalary ?? Math.floor((annualIncome as number) / 12);

    if (salary >= 40000) {
      color = NoRecommendationTilesColorEnum.GREEN;
    } else if (salary > 25000 && salary < 40000) {
      color = NoRecommendationTilesColorEnum.ORANGE;
      label = 'Moderate';
      value = '< ₹40000';
    } else {
      color = NoRecommendationTilesColorEnum.RED;
      label = 'Low';
      value = '< ₹25000';
    }

    return {
      type: NotEligibleDetailsTypeEnum.INCOME,
      color,
      label,
      value,
    };
  }

  public getMissedPaymentCategory(report: BureauReportDataType): {
    type: NotEligibleDetailsTypeEnum;
    color: NoRecommendationTilesColorEnum;
    label?: string;
    value: string;
  } {
    const { month, year } = DateTime.now().minus({ months: 6 });
    let missedPaymentsInLast6Months = 0;
    for (const account of report.accountDetails) {
      for (const dpd of account.daysPastDue) {
        if (Number(dpd.year) >= year && Number(dpd.month) >= month && Number(dpd.days) > 0) {
          missedPaymentsInLast6Months += 1;
        }
      }
    }
    let color: NoRecommendationTilesColorEnum;
    let label: string | undefined;

    if (missedPaymentsInLast6Months === 0) {
      color = NoRecommendationTilesColorEnum.GREEN;
    } else if (missedPaymentsInLast6Months >= 1 && missedPaymentsInLast6Months <= 2) {
      color = NoRecommendationTilesColorEnum.ORANGE;
      label = 'few';
    } else {
      color = NoRecommendationTilesColorEnum.RED;
      label = 'multiple';
    }

    return {
      type: NotEligibleDetailsTypeEnum.MISSED_PAYMENT,
      label,
      color,
      value: String(missedPaymentsInLast6Months),
    };
  }

  public async getPincodeEligibilityDetails(
    pincode: number,
    customer: Customer,
  ): Promise<NotEligibleReasonDataType | void> {
    const result = await CredilioApi.pincodeBasedServiceableLenders({ customerId: customer.id }, pincode);
    if (!result.data) {
      return;
    }
    const serviceableLenders = result.data.lenderIds;
    const activeLenderCount = result.data.activeLenderCount;
    let isLocationOnlyEligibleForSBM = false;
    if (serviceableLenders.length === 1) {
      isLocationOnlyEligibleForSBM = serviceableLenders[0] === LenderEnum.CREDILIO_GILD;
    }

    const color =
      serviceableLenders.length >= activeLenderCount
        ? NoRecommendationTilesColorEnum.GREEN
        : isLocationOnlyEligibleForSBM || !serviceableLenders.length
        ? NoRecommendationTilesColorEnum.RED
        : NoRecommendationTilesColorEnum.ORANGE;

    const label = color === NoRecommendationTilesColorEnum.RED ? 'not eligible' : undefined;

    return {
      type: NotEligibleDetailsTypeEnum.PINCODE,
      color,
      label,
    };
  }

  public async shouldRefreshBureauReport(customerId: number): Promise<boolean> {
    const now = DateTime.now();
    const oneMonthAgo = now.minus({ months: 1 });

    // Single query to get bureau report with refresh_date, type, and report (POJO for faster response)
    const bureauReport = await BureauReport.query()
      .where('customer_id', customerId)
      .select('refresh_date', 'type', 'report')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .pojo<{ refresh_date: DateTime; type: BureauReportTypeEnum; report: any }>()
      .first();

    // No bureau report - allow initial fetch
    if (!bureauReport) {
      return true;
    }

    // If type is BUREAU and report is null, allow refresh regardless of refresh_date
    if (bureauReport.type === BureauReportTypeEnum.BUREAU && !bureauReport.report) {
      return true;
    }

    // Bureau report is recent - don't refresh
    if (bureauReport.refresh_date > oneMonthAgo) {
      return false;
    }

    // Bureau report is old - check for recent plan (POJO for faster response)
    const recentPlan = await CustomerNovioScorePlan.query()
      .where('customer_id', customerId)
      .andWhere('status', NovioScorePlanStatusEnum.ACTIVE)
      .andWhere('end_date', '>', now.toISO())
      .andWhere('start_date', '>', oneMonthAgo.toISO())
      .select(1)
      .pojo()
      .first();

    return !recentPlan;
  }

  public getBureauAccountsData(bureauReport: BureauReportDataType): {
    ccCount: number;
    loanCount: number;
    ccAccounts: string[];
    loanAccountTypes: string[];
  } {
    const ccCount = bureauReport.totalActiveCreditCardCount || 0;

    const loanAccounts = bureauReport.accountDetails.filter(
      (account) => account.isLoanAccount && account.accountStatus.toUpperCase() === AccountStatusEnum.ACTIVE,
    );

    const ccAccounts = (bureauReport.activeCreditCardAccounts || [])
      .map((account) => account.bankName)
      .filter((bankName) => bankName && bankName.trim() !== '');

    const loanAccountTypes = loanAccounts
      .map((account) => account.accountType)
      .filter((accountType) => accountType && accountType.trim() !== '');

    return { ccCount, loanCount: loanAccounts.length, ccAccounts, loanAccountTypes };
  }
}
export default new BureauReportService();
