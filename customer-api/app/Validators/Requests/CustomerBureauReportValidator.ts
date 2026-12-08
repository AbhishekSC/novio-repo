import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';
import { GenderEnum } from 'Contracts/enums/GenderEnum';

export default class CustomerBureauReportValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fetchDate: schema.date.optional(),
    refreshDate: schema.date.optional(),
    lastScoreDifference: schema.number.optional(),
    report: schema.object().members({
      email: schema.string({}, [rules.email()]),
      score: schema.number([rules.range(0, 900)]),
      rating: schema.enum(Object.values(BureauRatingEnum)),
      gender: schema.enum.optional(Object.values(GenderEnum)),
      pan: schema.string({ trim: true }),
      addresses: schema.array.optional().members(
        schema.object.optional().members({
          city: schema.string.optional(),
          state: schema.string.optional(),
          pincode: schema.number.optional([rules.pincode()]),
          landmark: schema.string.optional(),
          addressLineOne: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
          addressLineTwo: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
          addressLineThree: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
        }),
      ),
      birthDate: schema.string({}, [rules.regex(Utils.DATE_YYYY_MM_DD)]),
      daysPastDue: schema.array.optional().members(
        schema.object.optional().members({
          days: schema.string.optional(),
          month: schema.string.optional(),
          year: schema.string.optional(),
          overdueAmount: schema.string.optional(),
        }),
      ),
      creditAge: schema.object.optional().members({
        days: schema.number.optional(),
        month: schema.number.optional(),
        year: schema.number.optional(),
      }),
      accountDetails: schema.array.optional().members(
        schema.object.optional().members({
          bankName: schema.string.optional(),
          accountNo: schema.string.optional(),
          creditAge: schema.object.optional().members({
            days: schema.number.optional(),
            month: schema.number.optional(),
            year: schema.number.optional(),
          }),
          ownership: schema.string.optional(),
          dateOpened: schema.string.optional({}, [rules.regex(Utils.DATE_YYYY_MM_DD)]),
          accountType: schema.string.optional(),
          daysPastDue: schema.array.optional().members(
            schema.object.optional().members({
              days: schema.string.optional(),
              month: schema.string.optional(),
              year: schema.string.optional(),
              overdueAmount: schema.string.optional(),
            }),
          ),
          dateReported: schema.string.optional({}, [rules.regex(Utils.DATE_YYYY_MM_DD)]),
          accountStatus: schema.string.optional(),
          amountOverdue: schema.string.optional(),
          creditCardLimit: schema.string.optional(),
          highestCredit: schema.string.optional(),
          currentBalance: schema.string.optional(),
          totalEmiCount: schema.number.optional(),
          totalCreditBalance: schema.number.optional(),
          totalCreditUtilized: schema.number.optional(),
          totalEmiOnTimeCount: schema.number.optional(),
        }),
      ),
      creditEnquires: schema.object.optional().members({
        last7Days: schema.number.optional(),
        last30Days: schema.number.optional(),
        last90Days: schema.number.optional(),
        last180Days: schema.number.optional(),
      }),
      nonCreditEnquires: schema.object.optional().members({
        last7Days: schema.number.optional(),
        last30Days: schema.number.optional(),
        last90Days: schema.number.optional(),
        last180Days: schema.number.optional(),
      }),
      lastUpdatedDate: schema.string({}, [rules.regex(Utils.DATE_YYYY_MM_DD)]),
      minimumVintageDate: schema.string.optional(),
      creditEnquiresDetails: schema.array.optional().members(
        schema.object.optional().members({
          bankName: schema.string.optional(),
          enquiryReason: schema.string.optional(),
          enquiryDate: schema.string.optional({}, [rules.regex(Utils.DATE_DD_MM_YYYY)]),
        }),
      ),
      vintageDateAndBankNames: schema.array.optional().members(
        schema.object.optional().members({
          date: schema.object.optional().anyMembers(),
          bankName: schema.string.optional(),
          accountType: schema.string.optional(),
          accountStatus: schema.string.optional(),
        }),
      ),
      scoreHistory: schema.array.optional().members(
        schema.object.optional().members({
          score: schema.number.optional(),
          month: schema.number.optional(),
          year: schema.number.optional(),
        }),
      ),
      emiAndCreditLimitDetails: schema.object.optional().members({
        maxAutoLoan: schema.number.optional(),
        maxAutoLoanEmi: schema.number.optional(),
        maxCreditLimit: schema.number.optional(),
        maxPersonalLoan: schema.number.optional(),
        totalAutoLoanEmi: schema.number.optional(),
        totalHomeLoanEmi: schema.number.optional(),
        totalOtherLoanEmi: schema.number.optional(),
        maxPersonalLoanEmi: schema.number.optional(),
        totalPersonalLoanEmi: schema.number.optional(),
        otherUnsecuredLoanEmi: schema.number.optional(),
        totalCcOutstandingBalance: schema.number.optional(),
      }),
      pendingSince: schema.number.optional(),
      doesCustomerHasBadPaymentRating: schema.boolean.optional(),
      doesCustomerHasBadSettlementAmount: schema.boolean.optional(),
      doesCustomerHasBadAssetClassification: schema.boolean.optional(),
      securedAccounts: schema.string.optional(),
      settledAccountsCount: schema.string.optional(),
      totalOutstanding: schema.string.optional(),
      unSecuredAccounts: schema.string.optional(),
      homeLoanEmi: schema.number.optional(),
      otherLoanEmi: schema.number.optional(),
      creditCardEmi: schema.number.optional(),
      consumerLoanEmi: schema.number.optional(),
      personalLoanEmi: schema.number.optional(),
      settledAmount: schema.string.optional(),
      totalAccounts: schema.string.optional(),
      activeAccounts: schema.string.optional(),
      inActiveAccounts: schema.string.optional(),
      totalEmiCount: schema.number.optional(),
      onTimePayments: schema.number.optional(),
      creditUtilization: schema.number.optional(),
      lastMonthDpdCount: schema.number.optional(),
      sixMonthsDpdCount: schema.number.optional(),
      sixMonthsMaxDpdDays: schema.number.optional(),
      threeMonthsDpdCount: schema.number.optional(),
      totalEmiOnTimeCount: schema.number.optional(),
      currentMonthDpdCount: schema.number.optional(),
      currentOverdueAmount: schema.number.optional(),
      maxCreditLimitAmount: schema.number.optional(),
      twelveMonthsDpdCount: schema.number.optional(),
      maxHighestCreditLimit: schema.number.optional(),
      threeMonthsMaxDpdDays: schema.number.optional(),
      sixMonthsOverdueAmount: schema.number.optional(),
      twelveMonthsMaxDpdDays: schema.number.optional(),
      threeMonthsOverdueAmount: schema.number.optional(),
      twentyFourMonthsDpdCount: schema.number.optional(),
      twelveMonthsOverdueAmount: schema.number.optional(),
      twentyFourMonthsMaxDpdDays: schema.number.optional(),
      lastMonthCreditEnquiryCount: schema.number.optional(),
      totalOneMonthEnquiriesCount: schema.number.optional(),
      totalSixMonthsEnquiriesCount: schema.number.optional(),
      twentyFourMonthsOverdueAmount: schema.number.optional(),
      currentMonthCreditEnquiryCount: schema.number.optional(),
      totalThreeMonthsEnquiriesCount: schema.number.optional(),
      creditScoreSegment: schema.string.optional(),
      latestAccountOpenDate: schema.string.optional(),
      securedAccountCount: schema.number.optional(),
      unSecuredAccountCount: schema.number.optional(),
      totalCreditCardAvailableBalance: schema.number.optional(),
      totalCreditCardUsedBalance: schema.number.optional(),
      totalCreditCardLimit: schema.number.optional(),
    }),
    isCrif: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'otp.required': 'Otp is required',
  };
}
