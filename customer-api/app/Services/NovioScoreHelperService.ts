import {
  AdverseRemarkMapping,
  BureauRatingDisplayDetailsMapping,
  CreditAgeTips,
  CreditEnquiryMapping,
  CreditEnquiryTips,
  CreditMixTips,
  CreditUsageMapping,
  CreditUtilizationTips,
  LatePaymentCountMapping,
  NovioScoreDriverRemarkDisplayValues,
  OverdueAmountMapping,
  PaymentHistoryTips,
  profileColorMapping,
  ScoreComparisonRemarkDetails,
  tagActionMapping,
} from 'Contracts/constants/NovioScore';
import {
  AccountDetailResponseType,
  BureauReportAccountDetailsType,
  BureauSummaryDataType,
  CreditAgeDataType,
} from 'Contracts/types/Bureau';
import {
  NovioScoreDetails,
  NovioScoreDriverAccountDetailsType,
  NovioScoreDriversDetailsType,
  PdfAccountDetailsType,
  PdfBureauSummaryType,
  ProgressDetailType,
  ScoreHistoryType,
} from 'Contracts/types/NovioScore';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import {
  NovioScoreDriverRemarkEnum,
  NovioScoreDriverEnum,
  NovioScoreImprovementAreasEnum,
} from 'Contracts/enums/NovioScore';
import { BankDisplayNameMapping, BankIconMapping } from 'Contracts/constants/NovioScore';
import _ from 'lodash';
import CustomerNovioScoreHistoryService from './CustomerNovioScoreHistoryService';

class NovioScoreHelperService {
  public getNovioScoreDrivers(summaryReport: BureauSummaryDataType): NovioScoreDriversDetailsType[] {
    const onTimePayments = summaryReport.totalOnTimePaymentPercentage;
    const creditUtilization = summaryReport.totalCreditCardUtilization;
    const creditAge = summaryReport.creditAge;
    const totalSixMonthsEnquiriesCount = summaryReport.totalSixMonthsEnquiriesCount;
    const activeSecuredAccountCount = summaryReport.totalActiveSecuredAccountCount;
    const totalActiveAccountsCount = summaryReport.totalActiveAccountsCount;

    const activeSecuredAccountPercentage = activeSecuredAccountCount
      ? Math.round((activeSecuredAccountCount / totalActiveAccountsCount) * 100)
      : 0;

    const onTimePaymentData: NovioScoreDriversDetailsType = {
      type: NovioScoreDriverEnum.PAYMENT_HISTORY,
      value: `${onTimePayments} %`,
      remark: this.getDelayedPaymentDetails(summaryReport),
    };
    const creditUsageData: NovioScoreDriversDetailsType = {
      type: NovioScoreDriverEnum.CREDIT_USAGE,
      value: `${creditUtilization} %`,
      remark: this.getCreditUtilizationRemark(summaryReport),
    };
    const creditMixData: NovioScoreDriversDetailsType = {
      type: NovioScoreDriverEnum.CREDIT_MIX,
      value: `${activeSecuredAccountPercentage} %`,
      remark: this.getCreditMixRemark(summaryReport),
    };
    const creditAgeData: NovioScoreDriversDetailsType = {
      type: NovioScoreDriverEnum.CREDIT_AGE,
      value: `${creditAge?.years}y ${creditAge?.months}m`,
      remark: this.getCreditAgeRemark(creditAge),
    };
    const creditEnquiryData: NovioScoreDriversDetailsType = {
      type: NovioScoreDriverEnum.CREDIT_ENQUIRIES,
      value: `${totalSixMonthsEnquiriesCount}`,
      remark: this.getCreditEnquiryRemark(summaryReport),
    };
    return [onTimePaymentData, creditUsageData, creditMixData, creditAgeData, creditEnquiryData];
  }

  public getCreditEnquiryRemark(summaryReport: BureauSummaryDataType): NovioScoreDriverRemarkEnum {
    const totalSixMonthsEnquiriesCount = summaryReport.totalSixMonthsEnquiriesCount;
    const latestAccountOpenDate = summaryReport.latestAccountOpenDate;
    const lastUpdatedDate = DateTime.fromISO(summaryReport.lastUpdatedDate);

    const latestAccountOpenedDate = latestAccountOpenDate
      ? DateTime.fromFormat(latestAccountOpenDate, 'yyyy-MM-dd')
      : undefined;

    if (totalSixMonthsEnquiriesCount <= 3) {
      const monthDiff = latestAccountOpenedDate?.isValid
        ? lastUpdatedDate?.diff(latestAccountOpenedDate, 'month').months
        : null;
      return monthDiff && monthDiff < 6 ? NovioScoreDriverRemarkEnum.EXCELLENT : NovioScoreDriverRemarkEnum.GOOD;
    }

    return totalSixMonthsEnquiriesCount <= 6 ? NovioScoreDriverRemarkEnum.FAIR : NovioScoreDriverRemarkEnum.NEEDS_HELP;
  }

  public getCreditAgeRemark(data: CreditAgeDataType): NovioScoreDriverRemarkEnum {
    if (_.isEmpty(data)) {
      return NovioScoreDriverRemarkEnum.NEEDS_HELP;
    }
    const diff = data.years * 12 + data.months;
    if (diff < 13) {
      return NovioScoreDriverRemarkEnum.NEEDS_HELP;
    } else if (diff < 37) {
      return NovioScoreDriverRemarkEnum.FAIR;
    } else if (diff < 61) {
      return NovioScoreDriverRemarkEnum.GOOD;
    }
    return NovioScoreDriverRemarkEnum.EXCELLENT;
  }

  public getCreditMixRemark(summaryReport: BureauSummaryDataType): NovioScoreDriverRemarkEnum {
    const activeSecuredAccountCount = summaryReport.totalActiveSecuredAccountCount;
    const activeUnsecuredAccountCount =
      summaryReport.totalActiveAccountsCount - summaryReport.totalActiveSecuredAccountCount; //considering all non secured accounts as unsecured accounts

    // Secured: 1-3, Unsecured: 1-4 => Excellent
    if (activeSecuredAccountCount >= 1 && activeSecuredAccountCount <= 3) {
      if (activeUnsecuredAccountCount >= 1 && activeUnsecuredAccountCount <= 4) {
        return NovioScoreDriverRemarkEnum.EXCELLENT;
      }
      // Secured: 1-2, Unsecured: 5-6 => Good
      if (activeUnsecuredAccountCount >= 5 && activeUnsecuredAccountCount <= 6) {
        return NovioScoreDriverRemarkEnum.GOOD;
      }
    }

    // Secured: 0, Unsecured: 0-10 => Poor (NEED_HELP)
    if (activeSecuredAccountCount === 0 && activeUnsecuredAccountCount >= 0 && activeUnsecuredAccountCount <= 10) {
      return NovioScoreDriverRemarkEnum.NEEDS_HELP;
    }

    // Secured: 0 or >3, Unsecured: 7-10 => Fair
    if (activeSecuredAccountCount === 0 || activeSecuredAccountCount > 3) {
      if (activeUnsecuredAccountCount >= 7 && activeUnsecuredAccountCount <= 10) {
        return NovioScoreDriverRemarkEnum.FAIR;
      }
    }

    // All other scenarios => Fair
    return NovioScoreDriverRemarkEnum.FAIR;
  }

  public getCreditUtilizationRemark(summaryReport: BureauSummaryDataType): NovioScoreDriverRemarkEnum {
    const creditUtilization = summaryReport.totalCreditCardUtilization;

    if (creditUtilization < 10) {
      return NovioScoreDriverRemarkEnum.EXCELLENT;
    } else if (creditUtilization < 30) {
      return NovioScoreDriverRemarkEnum.GOOD;
    } else if (creditUtilization < 40) {
      return NovioScoreDriverRemarkEnum.FAIR;
    }
    return NovioScoreDriverRemarkEnum.NEEDS_HELP;
  }

  public getDelayedPaymentDetails(summaryReport: BureauSummaryDataType): NovioScoreDriverRemarkEnum {
    const lastUpdatedDate = DateTime.fromISO(summaryReport.lastUpdatedDate);
    const daysPastDue = summaryReport.daysPastDue;

    let latePaymentInLastYear = 0;
    let latePaymentsInLastThreeYear = 0;

    for (const { days, month, year } of daysPastDue) {
      if (!Number(days)) {
        continue;
      }

      const date = DateTime.fromFormat(`01-${month}-${year}`, 'dd-M-yyyy');
      const diff = Math.abs(Math.floor(date.diff(lastUpdatedDate, 'month').months));

      if (diff <= 1) {
        latePaymentInLastYear++;
        latePaymentsInLastThreeYear++;
      } else if (diff <= 12) {
        latePaymentInLastYear++;
        latePaymentsInLastThreeYear++;
      } else if (diff <= 36) {
        latePaymentsInLastThreeYear++;
      }
    }

    if (!latePaymentsInLastThreeYear) {
      return NovioScoreDriverRemarkEnum.EXCELLENT;
    } else if (!latePaymentInLastYear && latePaymentsInLastThreeYear < 2) {
      return NovioScoreDriverRemarkEnum.GOOD;
    } else if (latePaymentInLastYear === 1 || latePaymentsInLastThreeYear >= 2) {
      return NovioScoreDriverRemarkEnum.FAIR;
    } else if (latePaymentInLastYear > 1) {
      return NovioScoreDriverRemarkEnum.NEEDS_HELP;
    }
    return NovioScoreDriverRemarkEnum.FAIR;
  }

  public async getNovioScoreDetails(
    customerId: number,
    summaryReport: BureauSummaryDataType,
  ): Promise<NovioScoreDetails> {
    const score = summaryReport.score;
    const lastUpdateScore = summaryReport.lastUpdateScore;
    const scoreComparisonRemarkDetails = ScoreComparisonRemarkDetails(score, lastUpdateScore);
    const bureauRating = summaryReport.rating;
    const lastUpdatedDate = DateTime.fromISO(summaryReport.lastUpdatedDate);
    const fetchDate = DateTime.fromISO(summaryReport.currentReportFetchDate || '');

    const ratingDetails = BureauRatingDisplayDetailsMapping[bureauRating];

    const scoreHistory = await this.getNovioScoreHistory(customerId, score, fetchDate);

    let progressData = [] as ProgressDetailType[];
    let noProgressDataMessage = 'Your progress report will be available next month';
    if (!summaryReport?.isFirstReport) {
      progressData = this.getProgressData(summaryReport);
      noProgressDataMessage = '';
    }

    return {
      scoreCardDetails: {
        ...ratingDetails,
        lastUpdateAt: Utils.formatDateWithOrdinal(lastUpdatedDate),
        score: String(score),
      },
      scoreProgressDetails: {
        scoreBasedTitle: scoreComparisonRemarkDetails,
        scoreHistory,
        progressData,
        noProgressDataMessage,
      },
    };
  }

  private getProgressData(summaryReport: BureauSummaryDataType): ProgressDetailType[] {
    return [
      this.getAdverseRemarkDetails(summaryReport),
      this.getAmountOverdueDetails(summaryReport),
      this.getPaymentHistoryDetails(summaryReport),
      this.getCreditUtilizationDetails(summaryReport),
      this.getEnquiryDetails(summaryReport),
    ];
  }

  private getEnquiryDetails(summaryReport: BureauSummaryDataType): ProgressDetailType {
    const currentUpdateEnquiryCount = summaryReport.currentUpdateSixMonthsEnquiryCount;
    const lastUpdateEnquiryCount = summaryReport.lastUpdateSixMonthsEnquiryCount;
    const currentUpdateValue = currentUpdateEnquiryCount ? `${currentUpdateEnquiryCount}` : 'No Enquiries';
    const lastUpdateValue = lastUpdateEnquiryCount ? `${lastUpdateEnquiryCount}` : 'No Enquiries';
    return {
      currentUpdateValue,
      lastUpdateValue,
      type: NovioScoreImprovementAreasEnum.CREDIT_ENQUIRIES,
      ...CreditEnquiryMapping(currentUpdateEnquiryCount, lastUpdateEnquiryCount),
    } as ProgressDetailType;
  }

  private getCreditUtilizationDetails(summaryReport: BureauSummaryDataType): ProgressDetailType {
    const currentUpdateCreditUsage = summaryReport.currentUpdateCreditUsage;
    const lastUpdateCreditUsage = summaryReport.lastUpdateCreditUsage;
    const totalCreditCardLimit = summaryReport.totalCreditCardLimit;
    const currentUpdateValue = currentUpdateCreditUsage ? `${currentUpdateCreditUsage} %` : '0 %';
    const lastUpdateValue = lastUpdateCreditUsage ? `${lastUpdateCreditUsage} %` : '0 %';
    return {
      currentUpdateValue,
      lastUpdateValue,
      type: NovioScoreImprovementAreasEnum.CREDIT_USAGE,
      ...CreditUsageMapping(currentUpdateCreditUsage, totalCreditCardLimit, lastUpdateCreditUsage),
    } as ProgressDetailType;
  }

  private getPaymentHistoryDetails(summaryReport: BureauSummaryDataType): ProgressDetailType {
    const currentUpdateLatePaymentCount = summaryReport.currentUpdateLatePaymentCount;
    const lastUpdateLatePaymentCount = summaryReport.lastUpdateLatePaymentCount;
    const currentUpdateValue = currentUpdateLatePaymentCount ? `${currentUpdateLatePaymentCount}` : 'No Late Payments';
    const lastUpdateValue = lastUpdateLatePaymentCount ? `${lastUpdateLatePaymentCount}` : 'No Late Payments';
    return {
      currentUpdateValue,
      lastUpdateValue,
      type: NovioScoreImprovementAreasEnum.LATE_PAYMENT,
      ...LatePaymentCountMapping(currentUpdateLatePaymentCount, lastUpdateLatePaymentCount),
    } as ProgressDetailType;
  }

  private getAmountOverdueDetails(summaryReport: BureauSummaryDataType): ProgressDetailType {
    const currentUpdateOverdueAmount = summaryReport.currentUpdateOverdueAmount;
    const lastUpdateOverdueAmount = summaryReport.lastUpdateOverdueAmount;
    const currentUpdateValue = currentUpdateOverdueAmount ? `${currentUpdateOverdueAmount}` : 'No Pending';
    const lastUpdateValue = lastUpdateOverdueAmount ? `${lastUpdateOverdueAmount}` : 'No Pending';
    return {
      currentUpdateValue,
      lastUpdateValue,
      type: NovioScoreImprovementAreasEnum.OVERDUE,
      ...OverdueAmountMapping(currentUpdateOverdueAmount, lastUpdateOverdueAmount),
    } as ProgressDetailType;
  }

  private getAdverseRemarkDetails(summaryReport: BureauSummaryDataType): ProgressDetailType {
    const currentUpdateAdverseRemarkAccounts = summaryReport.currentUpdateAdverseRemarkAccountCount;
    const lastUpdateAdverseRemarkAccounts = summaryReport.lastUpdateAdverseRemarkAccountCount;
    const currentUpdateValue = currentUpdateAdverseRemarkAccounts
      ? `${currentUpdateAdverseRemarkAccounts}`
      : 'No Accounts';
    const lastUpdateValue = lastUpdateAdverseRemarkAccounts ? `${lastUpdateAdverseRemarkAccounts}` : 'No Accounts';

    return {
      currentUpdateValue,
      lastUpdateValue,
      type: NovioScoreImprovementAreasEnum.ADVERSE_REMARK,
      ...AdverseRemarkMapping(currentUpdateAdverseRemarkAccounts, lastUpdateAdverseRemarkAccounts),
    } as ProgressDetailType;
  }

  private async getNovioScoreHistory(
    customerId: number,
    score: number,
    fetchDate: DateTime,
  ): Promise<ScoreHistoryType[]> {
    const customerScoreProgress = await CustomerNovioScoreHistoryService.createOrUpdateCustomerNovioScoreHistory(
      customerId,
      score,
      fetchDate,
    );
    const historyData = customerScoreProgress?.scoreHistory?.data ?? [];
    const target = customerScoreProgress?.target;

    if (target) {
      historyData.push({
        ...target,
        isTarget: true,
        order: Utils.MAX_NOVIO_SCORE_HISTORY_MONTH,
      });
    }

    return historyData;
  }

  public updateAccountDetails(accountDetails: BureauReportAccountDetailsType[]): NovioScoreDriverAccountDetailsType[] {
    const accounts = accountDetails.map((account) => {
      const reportedDate = DateTime.fromFormat(account.dateReported, 'yyyy-MM-dd');
      let balanceDetails = {};
      let totalAmountDetails = {};

      if (account.isCreditCardAccount) {
        balanceDetails = {
          displayValue: 'Limit Used',
          value: account.usedBalance,
        };
        totalAmountDetails = {
          displayValue: 'Credit Limit',
          value: account.creditCardLimit,
        };
      } else {
        balanceDetails = {
          displayValue: 'Outstanding Amount',
          value: account.usedBalance,
        };
        totalAmountDetails = {
          displayValue: 'Loan Amount',
          value: account.disbursedAmount,
        };
      }
      return Object.assign({}, account, {
        accountNo: Utils.maskString(account.accountNo, 4),
        icon: BankIconMapping[account.bankName?.toLowerCase()],
        lastReportedDate: reportedDate.isValid ? reportedDate.toFormat('dd LLL yyyy') : account.dateReported,
        bankDisplayName: BankDisplayNameMapping[account.bankName] ?? account.bankName,
        balanceDetails,
        totalAmountDetails,
      });
    });
    return this.sortAccount(accounts);
  }

  public sortAccount(accounts: NovioScoreDriverAccountDetailsType[]): NovioScoreDriverAccountDetailsType[] {
    return accounts.sort((currentAccount, nextAccount) => {
      // First, sort by account type (alphabetically)
      const accountTypeComparison = currentAccount.accountStatus.localeCompare(nextAccount.accountStatus);
      if (accountTypeComparison !== 0) {
        return accountTypeComparison;
      }

      // If account types are the same, sort by dateOpened (most recent first)
      const currentAccountOpeningDate = DateTime.fromFormat(currentAccount.dateOpened, 'yyyy-MM-dd');
      const nextAccountOpeningDate = DateTime.fromFormat(nextAccount.dateOpened, 'yyyy-MM-dd');

      // Handle invalid dates by pushing them to the end
      if (!currentAccountOpeningDate.isValid && !nextAccountOpeningDate.isValid) {
        return 0;
      }
      if (!currentAccountOpeningDate.isValid) {
        return 1;
      }
      if (!nextAccountOpeningDate.isValid) {
        return -1;
      }

      // Sort by date ascending (oldest first)
      return currentAccountOpeningDate.toMillis() - nextAccountOpeningDate.toMillis();
    });
  }

  public getTipsBanners(creditScoreDriver: NovioScoreDriverEnum): string[] {
    switch (creditScoreDriver) {
      case NovioScoreDriverEnum.PAYMENT_HISTORY:
        return PaymentHistoryTips;
      case NovioScoreDriverEnum.CREDIT_USAGE:
        return CreditUtilizationTips;
      case NovioScoreDriverEnum.CREDIT_MIX:
        return CreditMixTips;
      case NovioScoreDriverEnum.CREDIT_AGE:
        return CreditAgeTips;
      case NovioScoreDriverEnum.CREDIT_ENQUIRIES:
        return CreditEnquiryTips;
      default:
        return [];
    }
  }

  public transformAccountDetails(accounts: BureauReportAccountDetailsType[]): AccountDetailResponseType[] {
    //const GENERIC_ICON = 'https://cdn.credilio.in/static/lenders/logo/generic.svg';

    const transformedAccounts = accounts.map((account) => {
      const creditCardLimit = Number(account.creditCardLimit) || 0;
      const currentBalance = Number(account.usedBalance) || 0;
      return {
        hasHighestDpdCountInTwelveMonths: account.hasHighestDpdCountInTwelveMonths,
        bankName: BankDisplayNameMapping[account.bankName] ?? account.bankName ?? '',
        accountNo: Utils.maskString(account.accountNo, 4) ?? '',
        creditAge: account.creditAge ?? { days: 0, years: 0, months: 0 },
        ownership: account.ownership ?? '-',
        dateOpened: account.dateOpened ?? '',
        limitUsed: currentBalance,
        creditLimit: creditCardLimit,
        accountType: account.accountType ?? '',
        isCreditCardAccount: account.isCreditCardAccount,
        isLoanAccount: account.isLoanAccount,
        daysPastDue: account.daysPastDue ?? [],
        dateReported: account.dateReported ?? '',
        accountStatus: account.accountStatus ?? '',
        overdueAmount: account.overdueAmount ?? '0',
        highestCredit: account.highestCredit ?? '0',
        emiCount: account.emiCount ?? 0,
        currentBalance: `${account.usedBalance ?? '0'}`,
        securityStatus: account.securityStatus ?? '',
        creditCardLimit: account.creditCardLimit ?? '0',
        disbursedAmount: account.disbursedAmount ?? '0',
        totalCreditBalance: currentBalance,
        creditCardUtilization: account.creditCardUtilization ?? 0,
        creditCardUtilizationColor:
          (account.creditCardUtilization ?? 0) <= 30
            ? '#00FF00'
            : (account.creditCardUtilization ?? 0) < 60
            ? '#FFBF00'
            : '#FF0000',
        emiOnTimeCount: account.emiOnTimeCount ?? 0,
        onTimePaymentPercentageColor: (account.onTimePaymentPercentage ?? 0) < 95 ? '#EE4D37' : '#08C270',
        icon: BankIconMapping[account.bankName?.toLowerCase()],
        bankDisplayName: BankDisplayNameMapping[account.bankName] ?? account.bankName ?? '',
      };
    });

    return this.sortTransformedAccountDetails(transformedAccounts);
  }

  private sortTransformedAccountDetails(accounts: AccountDetailResponseType[]): AccountDetailResponseType[] {
    return accounts.sort((currentAccount, nextAccount) => {
      // First, sort by account status (alphabetically)
      const accountStatusComparison = currentAccount.accountStatus.localeCompare(nextAccount.accountStatus);
      if (accountStatusComparison !== 0) {
        return accountStatusComparison;
      }

      // If account status are the same, sort by dateOpened (oldest first)
      const currentAccountOpeningDate = DateTime.fromFormat(currentAccount.dateOpened, 'yyyy-MM-dd');
      const nextAccountOpeningDate = DateTime.fromFormat(nextAccount.dateOpened, 'yyyy-MM-dd');

      // Handle invalid dates by pushing them to the end
      if (!currentAccountOpeningDate.isValid && !nextAccountOpeningDate.isValid) {
        return 0;
      }
      if (!currentAccountOpeningDate.isValid) {
        return 1;
      }
      if (!nextAccountOpeningDate.isValid) {
        return -1;
      }

      // Sort by date ascending (oldest first)
      return currentAccountOpeningDate.toMillis() - nextAccountOpeningDate.toMillis();
    });
  }

  public generatePdfBureauSummary(summaryReport: BureauSummaryDataType): PdfBureauSummaryType {
    const DEFAULT_COLOR = '#db370eff';

    // Extract score and rating
    const score = summaryReport.score ?? 0;
    const bureauRating = summaryReport.rating;
    const bureauScore = {
      score,
      rating: BureauRatingDisplayDetailsMapping[bureauRating]?.rating ?? '',
      color: BureauRatingDisplayDetailsMapping[bureauRating]?.color ?? DEFAULT_COLOR,
    };

    // Payment history - cache remark to avoid double calculation
    const onTimePayments = summaryReport.totalOnTimePaymentPercentage ?? 0;
    const paymentHistoryRemarkEnum = this.getDelayedPaymentDetails(summaryReport);
    const paymentHistory = {
      value: `${onTimePayments}%`,
      remark: NovioScoreDriverRemarkDisplayValues[paymentHistoryRemarkEnum],
      color: profileColorMapping[paymentHistoryRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalEmiCount: summaryReport.totalEmiCount ?? 0,
      onTimeEmiCount: summaryReport.totalEmiOnTimeCount ?? 0,
    };

    // Credit usage - calculate actual limit used
    const creditUtilization = summaryReport.totalCreditCardUtilization ?? 0;
    const totalCreditCardLimit = summaryReport.totalCreditCardLimit ?? 0;
    const creditUsageRemarkEnum = this.getCreditUtilizationRemark(summaryReport);
    const creditUsage = {
      value: `${creditUtilization}%`,
      remark: NovioScoreDriverRemarkDisplayValues[creditUsageRemarkEnum],
      color: profileColorMapping[creditUsageRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalLimit: totalCreditCardLimit,
      limitUsed: summaryReport.totalCreditCardUsedBalance ?? 0,
    };

    // Credit mix - cache remark to avoid double calculation
    const creditMixRemarkEnum = this.getCreditMixRemark(summaryReport);
    const activeSecuredAccountPercentage =
      summaryReport.totalActiveSecuredAccountCount && summaryReport.totalActiveAccountsCount
        ? Math.round((summaryReport.totalActiveSecuredAccountCount / summaryReport.totalActiveAccountsCount) * 100)
        : 0;
    const creditMix = {
      value: `${activeSecuredAccountPercentage}%`,
      remark: NovioScoreDriverRemarkDisplayValues[creditMixRemarkEnum],
      color: profileColorMapping[creditMixRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalActiveAccounts: Number(summaryReport.totalActiveAccountsCount) || 0,
      totalActiveSecuredAccounts: summaryReport.totalActiveSecuredAccountCount ?? 0,
      totalActiveUnSecuredAccounts:
        (summaryReport.totalActiveAccountsCount ?? 0) - (summaryReport.totalActiveSecuredAccountCount ?? 0),
    };

    // Credit age - cache remark to avoid double calculation
    const creditAgeData = summaryReport.creditAge;
    const creditAgeRemarkEnum = this.getCreditAgeRemark(creditAgeData);
    const creditAge = {
      value: `${summaryReport.creditAge?.years ?? 0}y ${summaryReport.creditAge?.months ?? 0}m`,
      remark: NovioScoreDriverRemarkDisplayValues[creditAgeRemarkEnum],
      color: profileColorMapping[creditAgeRemarkEnum]?.text ?? DEFAULT_COLOR,
    };

    const totalSixMonthsEnquiriesCount = summaryReport.totalSixMonthsEnquiriesCount ?? 0;
    const creditEnquiriesRemarkEnum = this.getCreditEnquiryRemark(summaryReport);
    const creditEnquiries = {
      value: totalSixMonthsEnquiriesCount,
      remark: NovioScoreDriverRemarkDisplayValues[creditEnquiriesRemarkEnum],
      color: profileColorMapping[creditEnquiriesRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalSixMonthLoanEnquiryCount: summaryReport.totalSixMonthLoanEnquiryCount ?? 0,
      totalSixMonthCreditEnquiryCount: summaryReport.totalSixMonthCreditCardEnquiryCount ?? 0,
    };

    const {
      accountDetails,
      panVariations,
      birthDateVariations,
      mobileVariations,
      nameVariations,
      emailVariations,
      addressVariations,
      scoreFactors,
      reportId,
      dateOfIssue,
      creditEnquiresDetails,
    } = summaryReport;
    const accountDetailsArray = accountDetails ?? [];
    const categorizedAccounts = this.categorizeAndSortAccounts(accountDetailsArray);
    return {
      ...categorizedAccounts,
      bureauScore,
      paymentHistory,
      creditUsage,
      creditMix,
      creditAge,
      creditEnquiries,
      primaryAccountSummary: summaryReport.primaryAccountSummary,
      activeSecuredAccountsCount: summaryReport.totalActiveSecuredAccountCount ?? 0,
      activeUnsecuredAccountsCount:
        (summaryReport.totalActiveAccountsCount ?? 0) - (summaryReport.totalActiveSecuredAccountCount ?? 0),
      activeVehicleLoanCount: summaryReport.totalActiveVehicleLoanCount ?? 0,
      activePersonalLoanCount: summaryReport.totalActivePersonalLoanCount ?? 0,
      activeHousingLoanCount: summaryReport.totalActiveHousingLoanCount ?? 0,
      activeEducationalLoanCount: summaryReport.totalActiveEducationalLoanCount ?? 0,
      activeBusinessLoanCount: summaryReport.totalActiveBusinessLoanCount ?? 0,
      activeAccountsCount: Number(summaryReport.totalActiveAccountsCount) || 0,
      closedAccountsCount: Number(summaryReport.totalInActiveAccountsCount) || 0,
      activeCreditCardCount: summaryReport.totalActiveCreditCardCount ?? 0,
      totalAccountsCount: summaryReport.totalAccountsCount ?? 0,
      totalActiveLoanAccountCount: summaryReport.totalActiveLoanAccountCount ?? 0,
      panVariations,
      birthDateVariations,
      mobileVariations,
      nameVariations,
      emailVariations,
      addressVariations,
      scoreFactors,
      reportId,
      dateOfIssue,
      scoreHistory: summaryReport.scoreHistory,
      tagActionMapping,
      creditEnquiresDetails,
    };
  }

  /**
   * Categorizes accounts by type and inserts them sorted by active status and outstanding amount.
   */
  public categorizeAndSortAccounts(accounts: BureauReportAccountDetailsType[]): {
    creditCardAccounts: PdfAccountDetailsType[];
    securedLoanAccounts: PdfAccountDetailsType[];
    businessLoanAccounts: PdfAccountDetailsType[];
    housingLoanAccounts: PdfAccountDetailsType[];
    vehicleLoanAccounts: PdfAccountDetailsType[];
    personalLoanAccounts: PdfAccountDetailsType[];
    educationLoanAccounts: PdfAccountDetailsType[];
    consumerLoanAccounts: PdfAccountDetailsType[];
    othersLoanAccounts: PdfAccountDetailsType[];
  } {
    const creditCardAccounts: PdfAccountDetailsType[] = [];
    const securedLoanAccounts: PdfAccountDetailsType[] = [];
    const businessLoanAccounts: PdfAccountDetailsType[] = [];
    const housingLoanAccounts: PdfAccountDetailsType[] = [];
    const vehicleLoanAccounts: PdfAccountDetailsType[] = [];
    const personalLoanAccounts: PdfAccountDetailsType[] = [];
    const educationLoanAccounts: PdfAccountDetailsType[] = [];
    const consumerLoanAccounts: PdfAccountDetailsType[] = [];
    const othersLoanAccounts: PdfAccountDetailsType[] = [];

    for (const account of accounts) {
      const creditCardLimit = Number(account.creditCardLimit) || 0;
      const currentBalance = Number(account.usedBalance) || 0;

      const transformed: PdfAccountDetailsType = {
        ...account,
        bankName: BankDisplayNameMapping[account.bankName] ?? account.bankName ?? '',
        accountNo: Utils.maskString(account.accountNo, 4) ?? '',
        creditAge: account.creditAge ?? { days: 0, years: 0, months: 0 },
        limitUsed: currentBalance,
        creditLimit: creditCardLimit,
        currentBalance: `${account.usedBalance ?? '0'}`,
        totalCreditBalance: currentBalance,
        icon: BankIconMapping[account.bankName?.toLowerCase()],
        bankDisplayName: BankDisplayNameMapping[account.bankName] ?? account.bankName ?? '',
      };

      // Categorize and insert sorted by outstanding amount (max on top)
      if (account.isCreditCardAccount) {
        this.insertSorted(creditCardAccounts, transformed, currentBalance);
      }
      if (account.isSecuredLoanAccount) {
        this.insertSorted(securedLoanAccounts, transformed, currentBalance);
      }
      if (account.isBusinessLoanAccount) {
        this.insertSorted(businessLoanAccounts, transformed, currentBalance);
      }
      if (account.isHousingLoanAccount) {
        this.insertSorted(housingLoanAccounts, transformed, currentBalance);
      }
      if (account.isVehicleLoanAccount) {
        this.insertSorted(vehicleLoanAccounts, transformed, currentBalance);
      }
      if (account.isPersonalLoanAccount) {
        this.insertSorted(personalLoanAccounts, transformed, currentBalance);
      }
      if (account.isEducationLoanAccount) {
        this.insertSorted(educationLoanAccounts, transformed, currentBalance);
      }
      if (account.isConsumerLoanAccount) {
        this.insertSorted(consumerLoanAccounts, transformed, currentBalance);
      }

      if (
        account.isLoanAccount &&
        !account.isPersonalLoanAccount &&
        !account.isHousingLoanAccount &&
        !account.isVehicleLoanAccount &&
        !account.isEducationLoanAccount
      ) {
        this.insertSorted(othersLoanAccounts, transformed, currentBalance);
      }
    }

    return {
      creditCardAccounts,
      securedLoanAccounts,
      businessLoanAccounts,
      housingLoanAccounts,
      vehicleLoanAccounts,
      personalLoanAccounts,
      educationLoanAccounts,
      othersLoanAccounts,
      consumerLoanAccounts,
    };
  }

  /**
   * Inserts account into array maintaining order: active accounts first, then by outstanding amount (highest first)
   */
  private insertSorted(arr: PdfAccountDetailsType[], account: PdfAccountDetailsType, outstandingAmount: number): void {
    const isActive = account.accountStatus?.toLowerCase() === 'active';
    let i = 0;

    while (i < arr.length) {
      const currentIsActive = arr[i].accountStatus?.toLowerCase() === 'active';

      // Active accounts come before inactive
      if (isActive && !currentIsActive) {
        break;
      }
      // Inactive accounts go after active
      if (!isActive && currentIsActive) {
        i++;
        continue;
      }
      if (Number(arr[i].usedBalance) >= outstandingAmount) {
        i++;
        continue;
      }
      break;
    }

    arr.splice(i, 0, account);
  }
}

export default new NovioScoreHelperService();
