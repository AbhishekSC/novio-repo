import _ from 'lodash';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import BureauReportService from './BureauReportService';
import {
  AccountStatusEnum,
  BureauRatingEnum,
  BureauReportAccountTypeEnum,
  BureauReportTypeEnum,
  BureauServiceStatusEnum,
} from 'Contracts/enums/Bureau';
import { RegistrationScreenEnum, RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import {
  BureauRatingDetailsType,
  BureauReportDataType,
  BureauReportFetchInterval,
  InsightsType,
} from 'Contracts/types/Bureau';
import { DateTime } from 'luxon';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import { BureauReportAccountType } from 'Contracts/constants/bureau';
import { LenderEnum } from 'Contracts/enums/Lender';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';
import BureauReport from 'App/Models/BureauReport';
import { ResponseType } from 'Contracts/types/CommonType';
import BureauLenderMapping from 'App/Models/BureauLenderMapping';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import CustomerService from './CustomerService';
import { BureauProviderEnum } from 'Contracts/enums/Core';
import Mobile from 'App/Models/Mobile';
import BureauService from './BureauService';
import BureauApiService from 'App/Libraries/BureauApiService';

export type BureauReportResponseType = {
  action: {
    screen: CustomerScreenEnum;
  };
  bureauBandDetails: BureauRatingDetailsType;
  bureauScoreData: {
    value: string;
    change: 0;
    displayColor: string;
    description: string;
    descriptionColor: string;
    lastUpdatedDate: string;
    lastUpdatedDuration: string;
    insights: InsightsType;
    bureauRating?: BureauRatingEnum;
    lastRefreshDate?: string;
  };
  creditFactorData: {
    onTimePayment: {
      icon: string;
      value: null;
      range: string;
      impact: string;
    };
    creditUtilization: {
      icon: string;
      value: null;
      range: string;
      impact: string;
    };
    creditAge: {
      icon: string;
      value: null;
      range: string;
      impact: string;
    };
    totalAccountCount: {
      icon: string;
      value: null;
      range: string;
      impact: string;
    };
    creditEnquiries: {
      icon: string;
      value: null;
      range: string;
      impact: string;
    };
  };
  banners: BannerResponseType[];
};

export type RefreshBureauReportType = {
  success: boolean;
  message?: string;
  data?: BureauReportResponseType;
};

export type CustomerBureauReportResponseType = ResponseType<{
  rawReport: Record<string, unknown> | null;
  refreshDate: string | null;
  fetchDate: string | null;
  type: BureauReportTypeEnum;
  isCrif: boolean;
}>;

export type BureauOtpGenerationResponse = { technicalError: boolean; success: boolean };

export type BureauVerificationResponse = {
  technicalError?: boolean;
  bureauScore?: BureauRatingEnum;
  isBureauMaskedMobile?: boolean;
  bureauReport?: BureauReportDataType | null;
};

class CustomerBureauService {
  public async getProcessedBureauReport({
    customerId,
    bureauReport,
  }: {
    customerId: number;
    bureauReport?: BureauReport | null;
  }): Promise<BureauReportResponseType> {
    if (!bureauReport) {
      bureauReport = (await BureauReportService.getByCustomerId(customerId)) as BureauReport;
    }

    const bureauBandDetails = BureauReportService.getBureauBandDetails();

    const responseBody: BureauReportResponseType = {
      action: {
        screen: CustomerScreenEnum.CUSTOMER_BUREAU_SCORE_SCREEN,
      },
      bureauBandDetails,
      bureauScoreData: {
        value: '',
        change: 0,
        displayColor: '',
        description: '',
        descriptionColor: '',
        lastUpdatedDate: '',
        lastUpdatedDuration: '',
        insights: [],
      },
      creditFactorData: {
        onTimePayment: {
          icon: 'on_time_payment.svg',
          value: null,
          range: '',
          impact: 'High',
        },
        creditUtilization: {
          icon: 'credit_utilization.svg',
          value: null,
          range: '',
          impact: 'High',
        },
        creditAge: {
          icon: 'credit_age.svg',
          value: null,
          range: '',
          impact: 'Medium',
        },
        totalAccountCount: {
          icon: 'total_account_count.svg',
          value: null,
          range: '',
          impact: 'Low',
        },
        creditEnquiries: {
          icon: 'credit_enquiries.svg',
          value: null,
          range: '',
          impact: 'Low',
        },
      },
      banners: [],
    };

    if (
      !bureauReport ||
      Utils.isEmptyObject(bureauReport) ||
      !bureauReport.report ||
      Utils.isEmptyObject(bureauReport.report)
    ) {
      return Object.assign(responseBody, {
        action: {
          screen: RegistrationScreenEnum.BUREAU_NTC_SCREEN,
        },
      });
    }

    // Bureau Score Data
    const bureauScore = bureauReport.report?.score || BureauRatingEnum.NEW_TO_CREDIT;
    // Score is temp arrangement
    const range = bureauReport.report?.rating || BureauRatingEnum.NEW_TO_CREDIT;

    const [offerBanners, dynamicBanners] = await Promise.all([
      OfferBannerService.getBanner({
        type: `BUREAU_${range}` as OfferBannerTypeEnum,
        screen: responseBody.action.screen,
      }),
      OfferBannerService.getDynamicBanner({
        type: `BUREAU_${range}` as OfferBannerTypeEnum,
        screen: responseBody.action.screen,
        customerId,
      }),
    ]);

    const banners = _.sortBy(_.concat(dynamicBanners, offerBanners), [(o): number => o.order]);

    const isInvalidRange = !BureauReportService.checkIfValidBureauBandRange(range);

    const color = BureauReportService.getScoreRangeColor({ range });
    const description = isInvalidRange ? '' : bureauBandDetails[range as BureauRatingEnum]?.description;
    const descriptionColor = isInvalidRange ? '' : bureauBandDetails[range as BureauRatingEnum]?.descriptionColor;
    const lastUpdatedDate = DateTime.fromISO(bureauReport.report.lastUpdatedDate).isValid
      ? bureauReport.report.lastUpdatedDate
      : bureauReport.refreshDate?.toISO() || DateTime.now().toISO();
    const monthsSinceLastUpdate = bureauReport.refreshDate.isValid
      ? DateTime.now().diff(bureauReport.refreshDate, 'months').toObject().months || 0
      : 0;
    const lastUpdatedDuration = `Since Last ${monthsSinceLastUpdate <= 1 ? '' : monthsSinceLastUpdate} Month${
      monthsSinceLastUpdate <= 1 ? '' : 's'
    }`;
    const insights = isInvalidRange ? [] : BureauReportService.getBureauBandInsights(range);

    // Credit Factor Data
    const onTimePayment = Object.assign(
      {},
      responseBody.creditFactorData.onTimePayment,
      BureauReportService.getOnTimePaymentPercent(bureauReport.report),
    );
    const creditUtilization = Object.assign(
      {},
      responseBody.creditFactorData.creditUtilization,
      BureauReportService.calculateCreditCardUtilizationPercent(bureauReport.report),
    );
    const creditAge = Object.assign(
      {},
      responseBody.creditFactorData.creditAge,
      BureauReportService.getCreditAge(bureauReport.report),
    );
    const totalAccountCount = Object.assign(
      {},
      responseBody.creditFactorData.totalAccountCount,
      BureauReportService.getAccountCount(bureauReport.report),
    );
    const creditEnquiries = Object.assign(
      {},
      responseBody.creditFactorData.creditEnquiries,
      BureauReportService.getCreditEnquires(bureauReport.report, 30),
    );
    const canRefreshReport = BureauReportService.checkRefreshReportEligibility(bureauReport);
    const bureauRating = bureauReport.report?.rating;

    return Object.assign(responseBody, {
      bureauBandDetails,
      bureauScoreData: {
        value: bureauScore,
        displayColor: color,
        description,
        descriptionColor,
        lastUpdatedDate,
        lastUpdatedDuration,
        insights,
        canRefreshReport,
        bureauRating,
      },
      creditFactorData: {
        onTimePayment,
        creditUtilization,
        creditAge,
        totalAccountCount,
        creditEnquiries,
      },
      banners,
    });
  }

  public async refreshBureauReport(customerId: number): Promise<RefreshBureauReportType> {
    try {
      const customer = await CustomerService.getCustomer({ customerId });

      const bureauReport = await BureauReportService.getByCustomerId(customer.id);
      if (
        !bureauReport ||
        Utils.isEmptyObject(bureauReport) ||
        !bureauReport.report ||
        Utils.isEmptyObject(bureauReport.report)
      ) {
        return {
          success: false,
          message: 'Bureau Not Found. Please Register Again.',
        };
      }

      const refreshReportEligibility = BureauReportService.checkRefreshReportEligibility(bureauReport);
      if (!refreshReportEligibility) {
        return {
          success: false,
          message: 'Already Updated. Please Refresh Page.',
        };
      }

      const bureauResponse = await BureauService.fetchBureauReport({
        customerId: customer.id,
        customer,
        mobile: customer.mobile?.mobile,
      });

      if (bureauResponse?.report && !Utils.isEmptyObject(bureauResponse.report)) {
        const customerBureauReport = await BureauService.storeOrUpdateBureauReport({
          report: bureauResponse.report,
          customerId,
          fetchDate: bureauResponse.fetchDate ? DateTime.fromISO(bureauResponse.fetchDate) : DateTime.now(),
          type: bureauResponse.type ?? BureauReportTypeEnum.NTC,
          bureauProvider: bureauResponse.provider ?? BureauProviderEnum.CRIF,
        });

        const meta = Object.assign({}, customer.meta, {
          bureauScore:
            bureauResponse.bureauRating && bureauResponse.bureauRating !== BureauRatingEnum.NEW_TO_CREDIT
              ? bureauResponse.report.score
              : null,
          bureauRating: bureauResponse.bureauRating ?? BureauRatingEnum.NEW_TO_CREDIT,
          bureauProvider: bureauResponse.provider ?? BureauProviderEnum.CRIF,
        });

        await Customer.validateUpdate(customer.id, { meta });

        const processedBureauReport = await this.getProcessedBureauReport({
          customerId,
          bureauReport: customerBureauReport,
        });

        return {
          success: true,
          data: Object.assign(processedBureauReport, {
            bureauScoreData: {
              ...processedBureauReport.bureauScoreData,
              lastRefreshDate: DateTime.now().toISO(),
            },
          }),
        };
      }

      return {
        success: false,
        message: 'Something went wrong. Please try again later.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong. Please try again later.',
      };
    }
  }

  public async getBureauReportByMobile({ mobile }: { mobile: number }): Promise<CustomerBureauReportResponseType> {
    const customer = await CustomerService.getCustomerByMobile(mobile);
    if (!customer) {
      return {
        success: false,
        message: 'User with given mobile not found.',
      };
    }

    const bureauServiceResponse = await BureauApiService.fetchExistingReport(customer.id, {
      mobile,
      interval: BureauReportFetchInterval,
      rawReportRequired: true,
    });

    if (bureauServiceResponse.status !== BureauServiceStatusEnum.SUCCESS || !bureauServiceResponse.data?.rawReport) {
      return {
        success: false,
        message: 'Bureau report for given mobile not found.',
      };
    }

    const bureauData = bureauServiceResponse.data;

    return {
      success: true,
      data: {
        rawReport: bureauData.rawReport,
        refreshDate: bureauData.fetchDate,
        fetchDate: bureauData.fetchDate,
        type: bureauData.type,
        isCrif: bureauData.bureauProvider === BureauProviderEnum.CRIF,
      },
    };
  }

  public async fetchRegistrationCustomer(customerRegistrationId: number): Promise<CustomerRegistration> {
    const customerRegistration = await CustomerRegistration.find(customerRegistrationId);

    if (!customerRegistration) {
      throw new UnProcessableException('Customer not found');
    }

    return customerRegistration;
  }

  public async checkCustomerRegistration(customerRegistrationId: number): Promise<CustomerRegistration> {
    const customerRegistration = await CustomerRegistration.find(customerRegistrationId);
    if (!customerRegistration) {
      throw new UnProcessableException('Customer not found.');
    }

    return customerRegistration;
  }

  public async fetchBureauCreditCards(
    customer: Customer,
  ): Promise<{ lenderId: LenderEnum; dateOpened: string; accountNumber: string }[]> {
    const cardsData: { lenderId: LenderEnum; dateOpened: string; accountNumber: string }[] = [];
    const bureauReport = await BureauReportService.getByCustomerId(customer.id);
    if (!bureauReport) {
      return cardsData;
    }

    const creditCardAccounts = BureauReportService.filterBureauAccounts({
      accountDetails: bureauReport.report?.accountDetails,
      accountStatus: AccountStatusEnum.ACTIVE,
      accountType: BureauReportAccountType[BureauReportAccountTypeEnum.CREDIT_CARD],
    });

    if (!creditCardAccounts.length) {
      return cardsData;
    }

    const existingCardsFromBureau = await CustomerCreditCard.query()
      .where(CustomerCreditCard.queryColumn('customerId'), customer.id)
      .andWhere(CustomerCreditCard.queryColumn('isDeleted'), false)
      .andWhereRaw(`meta->>'source' = '${CustomerCreditCardSourceEnum.BUREAU_REPORT}'`);

    for (const bureauCard of creditCardAccounts) {
      const lenderToCheck: string = _.upperCase(bureauCard.bankName);

      const bureauLenderMapping = await BureauLenderMapping.query()
        .where(BureauLenderMapping.queryColumn('bankName'), lenderToCheck)
        .first();

      if (!bureauLenderMapping) {
        continue;
      }

      if (
        bureauLenderMapping &&
        !_.find(
          existingCardsFromBureau,
          (existingCard) =>
            existingCard.lenderId === bureauLenderMapping.lenderId &&
            existingCard?.meta?.accountNumber === bureauCard.accountNo &&
            existingCard?.meta?.dateOpened === bureauCard.dateOpened,
        )
      ) {
        cardsData.push({
          lenderId: bureauLenderMapping.lenderId,
          dateOpened: bureauCard.dateOpened,
          accountNumber: bureauCard.accountNo,
        });
      }
    }

    return cardsData;
  }

  public async getCustomerDetails(
    customerId?: number,
    customerRegistrationId?: number,
  ): Promise<{ mobile: number; firstName: string | null; lastName: string | null; pan?: string }> {
    if (customerId) {
      const customer = await Customer.query().where({ id: customerId }).preload('mobile').first();
      if (!customer?.mobile?.mobile) {
        throw new Error('Customer Mobile not found');
      }

      const customerRegistration = await CustomerRegistration.query()
        .where({ customerId, status: RegistrationStatusEnum.CUSTOMER_REGISTERED })
        .orderBy('createdAt', 'desc')
        .first();

      return {
        mobile: customerRegistration?.meta?.maskedMobile ?? customer.mobile.mobile,
        firstName: customer.firstName,
        lastName: customer?.lastName,
        pan: customer.pan,
      };
    } else if (customerRegistrationId) {
      const customerRegistration = await CustomerRegistration.find(customerRegistrationId);
      if (!customerRegistration) {
        throw new Error('Customer Registration not found');
      }

      const customerMobile = await Mobile.query()
        .where({ mobile: customerRegistration.mobile })
        .preload('customer', (customerQuery) => {
          customerQuery.select('pan');
        })
        .first();

      const pan = customerMobile?.customer?.pan;

      return {
        mobile: customerRegistration.mobile,
        firstName: customerRegistration.firstName,
        lastName: customerRegistration.lastName,
        pan,
      };
    }

    throw new Error('Customer details not found');
  }
}

export default new CustomerBureauService();
