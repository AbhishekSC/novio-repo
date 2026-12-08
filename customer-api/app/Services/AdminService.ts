import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import Database, { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { ModelPaginatorContract } from '@ioc:Adonis/Lucid/Orm';
import Comment from 'App/Models/Comment';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import {
  CustomerTimelineStatusMapping,
  CustomerTimelineTitleSubtitleMapping,
} from 'Contracts/constants/CustomerTimeline';
import NotFoundException from 'App/Exceptions/NotFoundException';
import MobileService from './MobileService';
import CustomerRegistrationService, { CustomerRegistrationListResponseType } from './CustomerRegistrationService';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import Mobile from 'App/Models/Mobile';
import { CustomerStatusAndStatusMapping, StatusAndDisplayStatusMapping } from 'Contracts/constants/Admin';
import CustomerService, { CustomerListResponseType } from './CustomerService';
import {
  CustomerCreditCardStatusEnum,
  CustomerOnboardingDisplayStatusEnum,
  NovioAdminScreenEnum,
  UnmaskCustomerResponse,
  CustomerSbmSummaryMaskFieldEnum,
  CustomerDetailsMaskFieldEnum,
  CustomerDcbSummaryMaskFieldEnum,
} from 'Contracts/enums/Admin';
import Customer from 'App/Models/Customer';
import { DateTime } from 'luxon';
import CustomerCreditCardService from './CustomerCreditCardService';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';
import { CustomerStatusEnum, PaymentChannel } from 'Contracts/enums/Customer';
import { UpiStatusEnum } from 'Contracts/enums/OliveUpi';
import { AdminCustomerUpiDetailsResponseType } from 'Contracts/types/OliveUpi';
import {
  OldRegistrationStatusEnum,
  RegistrationStatusEnum,
  TimelineStatusEnum,
} from 'Contracts/enums/CustomerRegistration';
import CustomerBureauService from './CustomerBureauService';
import CredilioApiService from 'App/Libraries/CredilioApi';
import BureauReportService from './BureauReportService';
import CreditCardApplicationService, { CreditCardApplicationType } from './CreditCardApplicationService';
import { CustomerCreditCardSource } from 'Contracts/constants/creditCard';
import Lender from 'App/Models/Lender';
import CreditCardNetwork from 'App/Models/CreditCardNetwork';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import { ValuePackType } from 'Contracts/types/ValuePack';
import CustomerThriweUserMapping from 'App/Models/CustomerThriweUserMapping';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import BatchUpdateService, { BatchUpdateSearchType } from './BatchUpdateService';
import BatchUpdate from 'App/Models/BatchUpdate';
import LenderMisBatchUpdateService from './LenderMisBatchUpdateService';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';
import { CredilioGidStatusDisplayMapping } from 'Contracts/constants/Spense';
import {
  CredilioGildStatusEnum,
  SpenseWebhookNameEnum,
  CustomerSbmSummaryTimelineEnum,
  SpenseEventNamesEnum,
  SpenseWebhookEventTypeEnumMapping,
} from 'Contracts/enums/SbmSpense';
import Admin from 'App/Models/Admin';
import { getAccessControlObject } from 'App/Policies/AdminPolicy';
import ForbiddenException from 'App/Exceptions/ForbiddenException';
import NovioAdminMaskLog from 'App/Models/NovioAdminMaskLog';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import BaseEnhancedModel from 'App/Models/BaseEnhancedModel';
import { CustomerHistoryResponseDataType } from 'App/Libraries/CredilioApi/CustomerHistory';
import BureauReport from 'App/Models/BureauReport';
import RewardsService from './RewardsService';
import CustomerWalletService from './CustomerWalletService';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import DcbSftpService from 'App/Libraries/sftp/DCB';
import { join } from 'path';
import os from 'os';
import fs from 'fs';
import { randomUUID } from 'crypto';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerDcbSummaryTimeline from 'App/Models/CustomerDcbSummaryTimeline';
import {
  DcbCustomerSummaryTimelineEnum,
  DcbSpenseEventNameEnum,
  DcbSpenseWebhookEventTypeEnumMapping,
} from 'Contracts/enums/DcbSpense';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import { CountType } from 'Contracts/types/Core';
import DcbTimeline from 'App/Models/DcbTimeline';
import UpiTransactionService from './Clickhouse/UpiTransactionService';

export type GetTimelineType = {
  id: number;
  page?: number;
  limit?: number;
};

type CustomerData = {
  customerId?: number;
  customerRegistrationId?: number;
};

export type OnboardingStatusesType = {
  displayStatus: string;
  status: string;
}[];

export type AdminCustomerListRequestType = {
  from?: string;
  to?: string;
  mobile?: number;
  email?: string;
  status?: CustomerOnboardingDisplayStatusEnum;
  customerCode?: string;
  page?: number;
  limit?: number;
};

export type AdminCustomerListResponseType = {
  id: number;
  name: string;
  registrationStartDate: DateTime;
  displayStatus: CustomerOnboardingDisplayStatusEnum;
};
interface ExtendedCustomerTimeline extends CustomerTimeline {
  title?: string;
  subtitle?: string;
  lender?: Lender;
  creditCardNetwork?: CreditCardNetwork;
}

export type AdminCustomerCreditCardsResponseType = {
  lenderName: string;
  cardName: string;
  network: string;
  sourceBy: string;
  createdAt: DateTime;
  status: CustomerCreditCardStatusEnum;
};

export type AdminCustomerDetailsResponseType = {
  customerDetails: {
    customerId?: number;
    mobileId?: number;
    status: CustomerOnboardingDisplayStatusEnum;
    registrationDate?: DateTime;
    pan?: string;
    dateOfBirth?: string;
    mobile: number;
    name?: string;
    code?: string;
    sbmEmail?: string;
    dcbEmail?: string;
    shouldShowSbmRetainButton?: boolean;
  };
  credilioDetails?: {
    createdAt: DateTime;
    mobile: number;
    leadType: string;
    sourceType: string;
    sourceName: string;
  };
  bureauReport?: {
    bureauScoreData: {
      bureauScore: string;
      band: BureauRatingEnum | null;
      lastUpdatedDate: string;
    };
    creditFactorData: {
      onTimePayment: {
        impact: string;
        value: null;
        range: string;
      };
      creditUtilization: {
        impact: string;
        value: null;
        range: string;
      };
      creditAge: {
        impact: string;
        value: null;
        range: string;
      };
      totalAccountCount: {
        impact: string;
        value: null;
        range: string;
      };
      creditEnquiries: {
        impact: string;
        value: null;
        range: string;
      };
    };
  };
};

export type AdminCustomerDetailsUnmaskResponseType = Partial<{
  pan: string;
  mobile: number | string;
  bureauScore: string;
  dateOfBirth: string;
  creditLimit: number;
  maritalStatus: string;
  gender: string;
  age: number;
  permanentAddress: string;
  presentAddress: string;
  totalTransactionAmount: number;
  atmTransactionAmount: number;
  onlineTransactionAmount: number;
  domesticAtmEnabled: boolean;
  domesticPosEnabled: boolean;
  domesticOnlineEnabled: boolean;
  domesticContactlessEnabled: boolean;
  internationalAtmEnabled: boolean;
  internationalPosEnabled: boolean;
  internationalOnlineEnabled: boolean;
  internationalContactlessEnabled: boolean;
}>;

export type AdminCustomerValuePackResponseType = {
  id: number;
  name: string;
  price: number;
  purchaseDate: DateTime;
  orderId: string;
  paymentStatus: string;
  modeOfPayment: string;
  thriweUserId: string;
  valuePackId: string;
  expiryDate: DateTime;
};

export type AdminCustomerValuePackDetailResponseType = ValuePackType & {
  purchaseDate?: DateTime;
  price?: number;
  expiryDate?: DateTime;
};

export type AdminCustomerWelcomeOfferResponseType = {
  sbmStatus: string;
  offer: WelcomeOfferOptionsEnum;
  offerSelectedDate: DateTime;
};

export type GetCustomerSbmSummaryTimelineType = {
  customerId: number;
  timelineType: CustomerSbmSummaryTimelineEnum;
  page?: number;
  limit?: number;
};

export type AdminCustomerSbmSummaryTimelineType = {
  event: SpenseEventNamesEnum;
  createdAt: DateTime;
  creditUtilization?: number;
};

export type CustomerDetailsQueryType = {
  model: typeof BaseEnhancedModel;
  customerId: number;
  fieldName: string;
};

export type UnmaskCustomerDetailsRequestType = {
  admin: Admin;
  customerId: number;
  screen: NovioAdminScreenEnum;
  fieldName: CustomerDetailsMaskFieldEnum | CustomerSbmSummaryMaskFieldEnum | CustomerDcbSummaryMaskFieldEnum;
  responsePath: string;
};

export type AdminCustomerDcbSummaryTimelineType = {
  event: DcbSpenseEventNameEnum;
  createdAt: DateTime;
  creditUtilization?: number;
};

export type GetCustomerDcbSummaryTimelineType = {
  customerId: number;
  timelineType: DcbCustomerSummaryTimelineEnum;
  page?: number;
  limit?: number;
};

export class AdminService {
  public async getCustomerIdByMobile(mobile: number): Promise<{ id: number }> {
    let customer: Mobile | CustomerRegistration | null = await MobileService.getMobile(mobile);
    if (customer) {
      return { id: customer.customerId };
    }

    customer = await CustomerRegistrationService.getCustomerRegistrationByMobile(mobile);
    if (customer) {
      return { id: customer.id };
    }

    throw new NotFoundException(`Enter a valid customer's number to proceed`);
  }

  public async getOnboardingStatusList(): Promise<OnboardingStatusesType> {
    return StatusAndDisplayStatusMapping;
  }

  public async customerList(
    payload: AdminCustomerListRequestType,
  ): Promise<SimplePaginatorContract<AdminCustomerListResponseType>> {
    const { status, ...queryData } = payload;

    if ((payload.mobile || payload.email) && !status) {
      const customersPaginator = await CustomerService.customerList(queryData);
      let customers = customersPaginator.all();

      if (customers.length) {
        customers = customers.map(
          (
            customer: CustomerListResponseType &
              Partial<{
                displayStatus: CustomerOnboardingDisplayStatusEnum;
                hasSummary: boolean;
                hasSbmSummary: boolean;
                hasDcbSummary: boolean;
              }>,
          ) => {
            customer.hasSbmSummary = customer?.sbmSummaryId ? true : false;
            customer.hasDcbSummary = customer?.dcbSummaryId ? true : false;
            customer.hasSummary = customer?.sbmSummaryId || customer.dcbSummaryId ? true : false;

            if (customer.status === CustomerStatusEnum.APPROVED) {
              customer.displayStatus = CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED;
            } else if (customer.status === CustomerStatusEnum.SUSPENDED) {
              customer.displayStatus = CustomerOnboardingDisplayStatusEnum.ACCOUNT_SUSPENDED;
            } else if (customer.status === CustomerStatusEnum.IN_PROGRESS) {
              customer.displayStatus = CustomerOnboardingDisplayStatusEnum.IN_PROGRESS;
            }

            return customer;
          },
        );

        return new SimplePaginator(
          customersPaginator.total,
          customersPaginator.perPage,
          customersPaginator.currentPage,
          ...customers,
        );
      }

      if (payload.email) {
        return new SimplePaginator(0, payload.limit || 20, payload.page || 1);
      }

      const customerRegistrationsPaginator = await CustomerRegistrationService.customerRegistrationList(queryData);
      let customerRegistrations = customerRegistrationsPaginator.all();
      customerRegistrations = customerRegistrations.map(
        (
          customerRegistration: CustomerRegistrationListResponseType &
            Partial<{
              registrationStartDate: DateTime;
              displayStatus: CustomerOnboardingDisplayStatusEnum;
            }>,
        ) => {
          customerRegistration.registrationStartDate = customerRegistration.createdAt;
          if (customerRegistration.status === RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP) {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.MOBILE_ENTERED;
          } else if (customerRegistration.status === RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN) {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.OTP_VERIFIED;
          } else if (
            [
              RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
              RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT,
              RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED,
            ].includes(customerRegistration.status as RegistrationStatusEnum)
          ) {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.PAN_VERIFIED;
          } else if (customerRegistration.status === RegistrationStatusEnum.CUSTOMER_SUSPENDED) {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.ACCOUNT_SUSPENDED;
          } else if (
            [
              RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
              RegistrationStatusEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD,
              RegistrationStatusEnum.BUREAU_FAILED_CREDILIO_DASHBOARD,
              RegistrationStatusEnum.CUSTOMER_REGISTERED,
            ].includes(customerRegistration.status as RegistrationStatusEnum)
          ) {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED;
          } else {
            customerRegistration.displayStatus = CustomerOnboardingDisplayStatusEnum.IN_PROGRESS;
          }
          return customerRegistration;
        },
      );

      return new SimplePaginator(
        customersPaginator.total,
        customersPaginator.perPage,
        customersPaginator.currentPage,
        ...customerRegistrations,
      );
    }

    payload.status = payload.status ?? CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED;
    const updatedPayload = Object.assign({}, payload, {
      status: payload.status ? CustomerStatusAndStatusMapping[payload.status] : null,
    });

    if (
      [
        CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED,
        CustomerOnboardingDisplayStatusEnum.ACCOUNT_SUSPENDED,
      ].includes(payload.status)
    ) {
      const customersPaginator = await CustomerService.customerList(updatedPayload);
      let customers = customersPaginator.all();
      customers = customers.map(
        (
          customer: CustomerListResponseType &
            Partial<{
              displayStatus: CustomerOnboardingDisplayStatusEnum;
              hasSummary: boolean;
              hasSbmSummary: boolean;
              hasDcbSummary: boolean;
            }>,
        ) => {
          customer.displayStatus = payload.status;
          customer.hasSbmSummary = customer?.sbmSummaryId ? true : false;
          customer.hasSummary = customer?.sbmSummaryId ? true : false;
          customer.hasDcbSummary = customer?.dcbSummaryId ? true : false;
          return customer;
        },
      );

      return new SimplePaginator(
        customersPaginator.total,
        customersPaginator.perPage,
        customersPaginator.currentPage,
        ...customers,
      );
    }

    if (payload.email) {
      return new SimplePaginator(0, payload.limit || 20, payload.page || 1);
    }

    const customersPaginator = await CustomerRegistrationService.customerRegistrationList(updatedPayload);
    let customerRegistrations = customersPaginator.all();
    customerRegistrations = customerRegistrations.map(
      (
        customerRegistration: CustomerRegistrationListResponseType &
          Partial<{
            registrationStartDate: DateTime;
            displayStatus: CustomerOnboardingDisplayStatusEnum;
          }>,
      ) => {
        customerRegistration.registrationStartDate = customerRegistration.createdAt;
        customerRegistration.displayStatus = payload.status;
        return customerRegistration;
      },
    );

    return new SimplePaginator(
      customersPaginator.total,
      customersPaginator.perPage,
      customersPaginator.currentPage,
      ...customerRegistrations,
    );
  }

  public fetchOnboardingStatus(
    status: CustomerStatusEnum | RegistrationStatusEnum,
  ): CustomerOnboardingDisplayStatusEnum {
    let displayStatusEnum = CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED;
    Object.keys(CustomerStatusAndStatusMapping).forEach((key) => {
      if (CustomerStatusAndStatusMapping[key as CustomerOnboardingDisplayStatusEnum].includes(status)) {
        displayStatusEnum = key as CustomerOnboardingDisplayStatusEnum;
      }
    });
    return displayStatusEnum;
  }

  public async customerDetails(id: number, user: Admin): Promise<AdminCustomerDetailsResponseType> {
    let customer: Customer | CustomerRegistration | null = await Customer.query()
      .where({ id })
      .preload('mobile')
      .first();

    if (customer) {
      const status = this.fetchOnboardingStatus(customer.status);

      const bureauReport = await CustomerBureauService.getProcessedBureauReport({ customerId: customer.id });
      const band = BureauReportService.getBureauRatingByScore({
        score: Number(bureauReport.bureauScoreData.value) || 0,
      });

      let dateOfBirth;
      let pan;
      if (customer.birthDate) {
        dateOfBirth = customer.birthDate.toFormat('dd/MM/yyyy');
      }
      if (customer.pan) {
        pan = customer.pan;
      }

      const bureauScoreValue = bureauReport.bureauScoreData.value;

      const processedBureauReport = {
        bureauScoreData: {
          bureauScore: bureauScoreValue,
          band,
          lastUpdatedDate: bureauReport.bureauScoreData.lastUpdatedDate,
        },
        creditFactorData: bureauReport.creditFactorData,
      };

      const credilioDetails = await CredilioApiService.getCustomerHistory(customer.id, customer.pan);
      const sbmCustomerDatails = await SbmCustomerDetail.findOneBy({ customerId: customer.id });
      const dcbCustomerDatails = await DcbCustomerDetail.findOneBy({ customerId: customer.id });

      let shouldShowSbmRetainButton = false;

      const admin = await Admin.find(user.id);
      if (admin?.roleId === AdminRolesEnum.ADMIN) {
        const customerSpenseTimeline = await CustomerSpenseTimeline.query()
          .select('eventName')
          .where({ customerId: customer.id })
          .andWhere('createdAt', '>=', DateTime.now().minus({ hours: 72 }).toISO())
          .andWhereIn('eventName', [
            SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
            SpenseEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
          ])
          .orderBy('createdAt', 'desc')
          .first();

        if (
          customerSpenseTimeline?.eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE &&
          sbmCustomerDatails?.creditCardClosureInitiated === true &&
          sbmCustomerDatails?.creditCardClosureWithdraw === false
        ) {
          shouldShowSbmRetainButton = true;
        }
      }

      return {
        customerDetails: {
          customerId: customer.id,
          mobileId: customer?.mobile?.id,
          name: customer.fullName,
          status,
          registrationDate: customer.createdAt,
          pan,
          dateOfBirth,
          mobile: customer?.mobile?.mobile,
          code: customer.code,
          sbmEmail: sbmCustomerDatails?.email,
          dcbEmail: dcbCustomerDatails?.email,
          shouldShowSbmRetainButton,
        },
        bureauReport: processedBureauReport,
        credilioDetails: credilioDetails.data,
      };
    }

    customer = await CustomerRegistration.find(id);
    if (!customer) {
      throw new NotFoundException('No customer found for given id');
    }

    const status = this.fetchOnboardingStatus(customer.status);

    let pan;
    if (customer.pan) {
      pan = customer.pan;
    }

    return {
      customerDetails: {
        status,
        mobile: customer.mobile,
        pan,
        name: customer.fullName,
      },
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async getCustomerDetailsByModel({ model, customerId, fieldName }: CustomerDetailsQueryType): Promise<any> {
    try {
      switch (model) {
        case SbmCustomerDetail:
          return model.query().where('customerId', customerId).select(fieldName).first();
        case DcbCustomerDetail:
          return model.query().where('customerId', customerId).select(fieldName).first();
        case Customer:
          return model.query().where('id', customerId).select(fieldName).first();
        case Mobile:
        case CustomerSbmSummary:
          return model.query().where('customerId', customerId).select(fieldName).first();
        case CustomerDcbSummary:
          return model.query().where('customerId', customerId).select(fieldName).first();
        case BureauReport:
          return model.query().where('customerId', customerId).select('report').first();
        default:
          return null;
      }
    } catch (error) {
      throw new Error(`Failed to fetch customer details`);
    }
  }

  private async fetchCredilioCustomerData(customerId: number): Promise<CustomerHistoryResponseDataType | null> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    try {
      const credilioDetails = await CredilioApiService.getCustomerHistory(customer.id, customer.pan);
      return credilioDetails?.data || null;
    } catch (error) {
      throw new Error(`Failed to fetch customer data`);
    }
  }

  public async unmaskCustomerDetails({
    admin,
    customerId,
    screen,
    fieldName,
    responsePath,
  }: UnmaskCustomerDetailsRequestType): Promise<AdminCustomerDetailsUnmaskResponseType> {
    const accessControlObject = getAccessControlObject(admin);
    let hasFieldAccess = false;
    if (screen === NovioAdminScreenEnum.CUSTOMER_SBM_SUMMARY) {
      const { canUnmask, hasAccess } = accessControlObject.customer.customerSbmSummary;
      hasFieldAccess = canUnmask[fieldName as CustomerSbmSummaryMaskFieldEnum] && hasAccess;
    }
    if (screen === NovioAdminScreenEnum.CUSTOMER_DCB_SUMMARY) {
      const { canUnmask, hasAccess } = accessControlObject.customer.customerDcbSummary;
      hasFieldAccess = canUnmask[fieldName as CustomerDcbSummaryMaskFieldEnum] && hasAccess;
    }
    if (screen === NovioAdminScreenEnum.CUSTOMER_DETAILS) {
      const { canUnmask, hasAccess } = accessControlObject.customer.profile;
      hasFieldAccess = canUnmask[fieldName as CustomerDetailsMaskFieldEnum] && hasAccess;
    }
    await NovioAdminMaskLog.validateCreate({
      adminId: admin.id,
      screen,
      fieldName,
      customerId,
      hasAccess: hasFieldAccess,
      responsePath,
    });
    if (!hasFieldAccess) {
      throw new ForbiddenException('You do not have access to view this information');
    }

    const modelToQuery = UnmaskCustomerResponse[screen]?.[responsePath];
    if (modelToQuery === 'FETCH_CREDILIO_DETAILS') {
      const credilioData = await this.fetchCredilioCustomerData(customerId);
      return {
        [fieldName]: credilioData?.[fieldName as keyof CustomerHistoryResponseDataType] || null,
      };
    }
    let fieldToQuery = fieldName as string;
    if (fieldName === CustomerDetailsMaskFieldEnum.DATE_OF_BIRTH) {
      fieldToQuery = 'birthDate';
    }
    if (
      [CustomerDetailsMaskFieldEnum.SBM_EMAIL, CustomerDetailsMaskFieldEnum.DCB_EMAIL].includes(
        fieldName as CustomerDetailsMaskFieldEnum,
      )
    ) {
      fieldToQuery = 'email';
    }
    const customerDetails = await this.getCustomerDetailsByModel({
      model: modelToQuery as typeof BaseEnhancedModel,
      customerId,
      fieldName: fieldToQuery,
    });
    if (fieldName === CustomerDetailsMaskFieldEnum.DATE_OF_BIRTH) {
      customerDetails[fieldName] = customerDetails?.[fieldToQuery]?.toFormat('dd/MM/yyyy');
    }
    if (fieldName === CustomerDetailsMaskFieldEnum.BUREAU_SCORE) {
      customerDetails[fieldName] = customerDetails?.report?.score;
    }
    return { [fieldName]: customerDetails?.[fieldToQuery] ?? customerDetails?.[fieldName] ?? '' };
  }

  public async customerCreditCards(
    customerId: number,
    page: number,
    limit = 5,
  ): Promise<SimplePaginatorContract<AdminCustomerCreditCardsResponseType>> {
    const paginatedCreditCards = await CustomerCreditCardService.getCustomerCreditCardList(customerId, page, limit);
    const creditCards = paginatedCreditCards.all();

    if (creditCards.length) {
      const updatedCreditCards = creditCards.map((creditCard) => ({
        lenderName: creditCard.lender?.name,
        cardName: creditCard.creditCardVariant?.name,
        network: creditCard.creditCardNetwork?.name,
        sourceBy: CustomerCreditCardSource[creditCard.meta.source],
        createdAt: creditCard.createdAt,
        status: creditCard.isVerified
          ? CustomerCreditCardStatusEnum.VERIFIED
          : CustomerCreditCardStatusEnum.NON_VERIFIED,
      }));

      return new SimplePaginator(
        paginatedCreditCards.total,
        paginatedCreditCards.perPage,
        paginatedCreditCards.currentPage,
        ...updatedCreditCards,
      );
    }

    return new SimplePaginator(0, limit, 1);
  }

  public async customerApplications(
    customerId: number,
    page: number,
    limit = 5,
  ): Promise<SimplePaginatorContract<CreditCardApplicationType>> {
    return CreditCardApplicationService.getApplicationsByCustomerId(customerId, page, limit);
  }

  public async getCustomerTimelinesAndComments(
    payload: GetTimelineType,
  ): Promise<SimplePaginatorContract<ExtendedCustomerTimeline>> {
    const { id, page, limit } = payload;
    const customerDetail = await this.getCustomeOrRegistrationDetail(id);
    const data = await CustomerTimeline.query()
      .select('id', 'status', 'createdAt', 'customerCreditCardId', 'meta')
      .if(customerDetail?.customerId, (ifQuery) => {
        ifQuery.where(CustomerTimeline.queryColumn('customerId'), '=', id);
      })
      .if(customerDetail.customerRegistrationId, (ifQuery) => {
        ifQuery.where(CustomerTimeline.queryColumn('customerRegistrationId'), '=', id);
      })
      .andWhereIn(CustomerTimeline.queryColumn('status'), [
        RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP,
        RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
        RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN,
        RegistrationStatusEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD,
        RegistrationStatusEnum.BUREAU_FAILED_CREDILIO_DASHBOARD,
        OldRegistrationStatusEnum.SIM_BINDING_COMPLETE,
        RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT,
        RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED,
        RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU,
        OldRegistrationStatusEnum.PAN_ENTERED_UPDATE_BUREAU,
        OldRegistrationStatusEnum.BUREAU_FLOW_VERIFY_MASKED_MOBILE,
        OldRegistrationStatusEnum.BUREAU_FAILED_CREDILIO_VERIFICATION,
        RegistrationStatusEnum.CUSTOMER_REGISTERED,
        RegistrationStatusEnum.CUSTOMER_SUSPENDED,
        TimelineStatusEnum.CREDIT_CARD_ADDED,
        TimelineStatusEnum.CREDIT_CARD_VARIANT_UPDATED,
        TimelineStatusEnum.CREDIT_CARD_NETWORK_UPDATED,
        TimelineStatusEnum.CREDIT_CARD_REMOVED,
        TimelineStatusEnum.LEAD_CREATED,
      ])
      .preload('customerCreditCard', (customerCreditCardQuery) => {
        customerCreditCardQuery.select('creditCardVariantId', 'lenderId', 'creditCardNetworkId');
        customerCreditCardQuery
          .preload('creditCardVariant', (creditCardVariantQuery) => {
            creditCardVariantQuery.select('name');
          })
          .preload('lender', (lenderQuery) => {
            lenderQuery.select('name');
          })
          .preload('creditCardNetwork', (creditCardNetworkQuery) => {
            creditCardNetworkQuery.select('name');
          });
      })
      .preload('comment', (commentQuery) => {
        commentQuery.select('adminId', 'remark', 'createdAt');
        commentQuery.preload('admin', (adminQuery) => {
          adminQuery.select('fullName');
        });
        commentQuery.orderBy('createdAt', 'desc');
      })
      .orderBy(CustomerTimeline.queryColumn('createdAt'), 'desc')
      .paginate(page ?? 1, limit ?? 10);
    return this.mappingTimelineAndComments(data);
  }

  public async mappingTimelineAndComments(
    data: ModelPaginatorContract<ExtendedCustomerTimeline>,
  ): Promise<SimplePaginatorContract<ExtendedCustomerTimeline>> {
    CustomerTimeline.$addColumn('title', {});
    CustomerTimeline.$addColumn('subtitle', {});
    const mappedTimelineData = data.all().map((customerTimeline: ExtendedCustomerTimeline) => {
      if (customerTimeline.status in CustomerTimelineStatusMapping) {
        customerTimeline.title = CustomerTimelineStatusMapping[customerTimeline.status];
        customerTimeline.subtitle = CustomerTimelineTitleSubtitleMapping[customerTimeline.status];
      }
      if (customerTimeline.status === TimelineStatusEnum.LEAD_CREATED) {
        customerTimeline.subtitle = customerTimeline?.meta?.adminLeadDetailUrl;
      }
      if (customerTimeline.status === TimelineStatusEnum.CREDIT_CARD_ADDED) {
        customerTimeline.subtitle = customerTimeline.customerCreditCard?.lender?.name;
      } else if (customerTimeline.status === TimelineStatusEnum.CREDIT_CARD_VARIANT_UPDATED) {
        customerTimeline.subtitle = `${customerTimeline.customerCreditCard?.creditCardVariant?.name}`;
      } else if (customerTimeline.status === TimelineStatusEnum.CREDIT_CARD_NETWORK_UPDATED) {
        customerTimeline.subtitle = `${customerTimeline.customerCreditCard?.creditCardVariant?.name} ${customerTimeline.customerCreditCard?.creditCardNetwork?.name}`;
      } else if (customerTimeline.status === TimelineStatusEnum.CREDIT_CARD_REMOVED) {
        if (customerTimeline.customerCreditCard?.creditCardVariant) {
          customerTimeline.subtitle = `${customerTimeline.customerCreditCard?.creditCardVariant?.name} ${
            customerTimeline.customerCreditCard?.creditCardNetwork
              ? customerTimeline.customerCreditCard?.creditCardNetwork?.name
              : ''
          }`;
        } else {
          customerTimeline.subtitle = `${customerTimeline.customerCreditCard?.lender.name}`;
        }
      }
      return customerTimeline;
    });

    return new SimplePaginator(data.total, data.perPage, data.currentPage, ...mappedTimelineData);
  }

  public async getCustomerUpiDetails(customerId: number): Promise<AdminCustomerUpiDetailsResponseType> {
    const customer = await Customer.findBy('id', customerId);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const { upiStatus } = customer;

    if (upiStatus === UpiStatusEnum.ACTIVATED) {
      const resultSet = await UpiTransactionService.getCustomerUpiTransactionCount(customer.code);
      const rows = (await resultSet.json()) as unknown as CountType[];
      const successfulPaymentCount = Number(rows[0]?.count ?? 0);
      return { registered: true, enabled: true, activated: true, successfulPaymentCount };
    }

    if (upiStatus === UpiStatusEnum.REGISTERED) {
      return { registered: true, enabled: true, activated: false };
    }

    if (upiStatus === UpiStatusEnum.ENABLED) {
      return { registered: false, enabled: true, activated: false };
    }

    return { registered: false, enabled: false, activated: false };
  }

  public async getCustomeOrRegistrationDetail(id: number): Promise<CustomerData> {
    const customer = await Customer.findBy('id', id);
    let customerRegistration;
    if (!customer) {
      customerRegistration = await CustomerRegistration.findBy('id', id);
      if (!customerRegistration) {
        throw new Error('Customer not found');
      }
      return { customerRegistrationId: customerRegistration.id };
    }
    return { customerId: customer.id };
  }

  public async createComment(commentData: Comment): Promise<Comment | null> {
    const { modelId } = commentData;
    const isTimelineExist = await CustomerTimeline.findBy('id', modelId);
    if (!isTimelineExist) {
      throw new Error('Timeline does not exist');
    }
    return await Comment.validateCreate({ ...commentData, modelName: CustomerTimeline.table });
  }

  public async customerValuePacks(
    customerId: number,
    page = 1,
    limit = 5,
  ): Promise<SimplePaginatorContract<AdminCustomerValuePackResponseType>> {
    const customerValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customerId)
      .preload('paymentTransaction')
      .preload('thriweUsers', (query) => {
        query.orderBy(CustomerThriweUserMapping.queryColumn('createdAt'), 'desc').first();
      })
      .paginate(page, limit);

    const customerValuePackData = customerValuePacks.map((customerValuePack) => {
      const isComplementaryValuePack = !!customerValuePack.meta.isComplementary;
      const customerThriweMapping = customerValuePack.thriweUsers?.[0];
      const thriweUserId = customerThriweMapping?.userId || null;
      const modeOfPayment = isComplementaryValuePack
        ? null
        : customerValuePack.paymentTransaction?.meta?.transactionCallbackResponse?.CHMOD || null;
      const paymentChannel = (modeOfPayment as keyof typeof PaymentChannel) ?? null;
      const validPaymentChannel = PaymentChannel[paymentChannel] || null;
      const paymentStatus = isComplementaryValuePack ? null : customerValuePack.transactionStatus;

      return {
        id: customerValuePack?.id ?? customerValuePack.paymentTransaction.id,
        name: customerValuePack.valuePack.name ?? null,
        price: isComplementaryValuePack ? 0 : customerValuePack.price ?? customerValuePack.valuePack.buyForAmount,
        purchaseDate: customerValuePack?.createdAt ?? null,
        orderId: customerValuePack.orderId ?? null,
        paymentStatus,
        modeOfPayment: validPaymentChannel,
        thriweUserId,
        valuePackId: customerValuePack.valuePackId,
        expiryDate: customerValuePack?.expiryDate ?? null,
      };
    });

    return new SimplePaginator(
      customerValuePacks.total,
      customerValuePacks.perPage,
      customerValuePacks.currentPage,
      ...customerValuePackData,
    );
  }

  public async getCustomerValuePackDetails(
    customerValuePackId: string,
  ): Promise<AdminCustomerValuePackDetailResponseType | null> {
    const customerValuePack = await CustomerValuePack.find(customerValuePackId);
    if (!customerValuePack || !customerValuePack.valuePack) {
      const paymentTransaction = await PaymentTransaction.find(customerValuePackId);
      if (!paymentTransaction || !paymentTransaction.meta?.valuePack) {
        return null;
      }

      const {
        createdAt,
        amount,
        meta: { valuePack },
      } = paymentTransaction;
      return {
        purchaseDate: createdAt,
        price: amount,
        ...valuePack,
      };
    }

    const { createdAt, expiryDate, price, valuePack } = customerValuePack;
    const isComplementaryValuePack = customerValuePack.meta.isComplementary ? true : false;

    return {
      purchaseDate: createdAt,
      expiryDate,
      price: isComplementaryValuePack ? 0 : price,
      ...valuePack,
      discountPercentage: isComplementaryValuePack ? 100 : valuePack.discountPercentage,
    };
  }

  public async showMisBatchUpdate(payload: BatchUpdateSearchType): Promise<BatchUpdate[]> {
    return BatchUpdateService.showMisBatchUpdate(payload);
  }

  public async storeLenderMisBatchUpdate(ctx: HttpContextContract): Promise<BatchUpdate> {
    return LenderMisBatchUpdateService.misBatchUpdate(ctx);
  }

  public async getCustomerWelcomeOffer(customerId: number): Promise<AdminCustomerWelcomeOfferResponseType | null> {
    const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.query()
      .pojo<AdminCustomerWelcomeOfferResponseType>()
      .select([
        `${SbmCustomerDetail.queryColumn('status')} AS sbmStatus`,
        `${SbmCustomerWelcomeOffer.queryColumn('offer')} AS offer`,
        `${SbmCustomerWelcomeOffer.queryColumn('offerSelectedDate')} AS offerSelectedDate`,
      ])
      .where(SbmCustomerWelcomeOffer.queryColumn('customerId'), customerId)
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerWelcomeOffer.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .first();

    if (sbmCustomerWelcomeOffer) {
      return {
        sbmStatus: CredilioGidStatusDisplayMapping[sbmCustomerWelcomeOffer.sbmStatus as CredilioGildStatusEnum],
        offer: sbmCustomerWelcomeOffer.offer,
        offerSelectedDate: sbmCustomerWelcomeOffer.offerSelectedDate,
      };
    }

    return null;
  }

  public async getSpenseWebhooks(): Promise<SpenseWebhookNameEnum[]> {
    return Object.values(SpenseWebhookNameEnum);
  }

  public async getCustomerSbmSummary(customerId: number): Promise<
    | (Partial<CustomerSbmSummary> & {
        customerName: string;
        totalEarnedRewards: number;
        promotionalCoins: number;
        normalCoins: number;
        totalSpentCoins: number;
      })
    | null
  > {
    const customer = await CustomerService.getCustomer({ customerId });

    const customerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });

    if (!customerSbmSummary) {
      throw new UnProcessableException(`One View summary not found!`);
    }

    const [customerBalance, spentCoins] = await Promise.all([
      RewardsService.getCustomerRewardsBalance(customerId),
      CustomerWalletService.getCustomerCoinsSpent(customerId),
    ]);

    const customerSbmSummaryDetails = customerSbmSummary.toObject();
    return {
      ...customerSbmSummaryDetails,
      customerName: customer.fullName,
      totalEarnedRewards: (customerBalance?.coins ?? 0) + (customerBalance?.promoCoins ?? 0),
      promotionalCoins: customerBalance?.promoCoins ?? 0,
      normalCoins: customerBalance?.coins ?? 0,
      totalSpentCoins: (spentCoins?.coins ?? 0) + (spentCoins?.promotionalCoins ?? 0),
    };
  }

  public async getCustomerSbmSummaryTimeline(
    payload: GetCustomerSbmSummaryTimelineType,
  ): Promise<AdminCustomerSbmSummaryTimelineType[] | null> {
    const { customerId, timelineType, page, limit } = payload;
    await CustomerService.getCustomer({ customerId });

    if (timelineType === CustomerSbmSummaryTimelineEnum.UPGRADE_LIMIT) {
      return CustomerSpenseTimeline.query()
        .pojo<AdminCustomerSbmSummaryTimelineType>()
        .select([
          `${CustomerSpenseTimeline.queryColumn('eventName')} as event`,
          `${CustomerSpenseTimeline.queryColumn('createdAt')} as createdAt`,
        ])
        .whereIn('eventName', SpenseWebhookEventTypeEnumMapping[timelineType])
        .andWhere('customerId', customerId)
        .orderBy('createdAt', 'desc')
        .paginate(page ?? 1, limit ?? 10);
    }

    return CustomerSbmSummaryTimeline.query()
      .pojo<{
        event: SpenseEventNamesEnum;
        createdAt: DateTime;
        creditUtilization?: number;
      }>()
      .select([
        ` event as event`,
        `${CustomerSbmSummaryTimeline.queryColumn('createdAt')} as createdAt`,
        Database.raw(
          `(${CustomerSbmSummaryTimeline.queryColumn('eventData')} ->> 'creditUtilization') as "creditUtilization"`,
        ),
      ])
      .where({ customerId, type: timelineType })
      .orderBy('createdAt', 'desc')
      .paginate(page ?? 1, limit ?? 10);
  }

  public async uploadFileToSftp(
    ctx: HttpContextContract,
  ): Promise<{ success: boolean; message: string; fileName: string }> {
    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload proper file');
    }

    if (!['xlsx'].includes(file?.extname as string)) {
      throw new UnProcessableException('Please upload only xlsx files');
    }

    if (file.hasErrors) {
      throw new UnProcessableException(file.errors?.[0]?.message);
    }

    // Validate that extname is safe (should already be validated as 'xlsx' above)
    const validExtension = ['xlsx'].includes(file.extname as string) ? file.extname : null;
    if (!validExtension) {
      throw new UnProcessableException('Invalid file extension');
    }

    // Use a secure UUID-based filename to prevent path traversal attacks
    const safeFileName = `${randomUUID()}.${validExtension}`;
    const localFilePath = join(os.tmpdir(), safeFileName);

    // Sanitize the original filename for remote storage using whitelist approach
    // Only allow alphanumeric characters, hyphens, underscores, and dots
    const sanitizedOriginalName =
      file.clientName
        ?.replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/\.{2,}/g, '.') // Replace 2 or more consecutive dots with single dot
        .replace(/^\.+|\.+$/g, '') || // Remove leading/trailing dots
      `upload_${Date.now()}.${validExtension}`;

    // Ensure the sanitized name has the correct extension
    const finalRemoteName = sanitizedOriginalName.endsWith(`.${validExtension}`)
      ? sanitizedOriginalName
      : `${sanitizedOriginalName}.${validExtension}`;

    try {
      await file.move(join(os.tmpdir()), { name: safeFileName, overwrite: true });

      const success = await DcbSftpService.uploadFile({
        localFilePath: localFilePath,
        remoteFilePath: finalRemoteName,
      });

      return {
        success,
        message: success ? 'File uploaded successfully' : 'File upload failed',
        fileName: finalRemoteName,
      };
    } finally {
      // Ensure temp file is always cleaned up, even if upload fails
      try {
        await fs.promises.unlink(localFilePath);
      } catch (error) {
        // Ignore errors during cleanup (file might not exist if move failed)
      }
    }
  }

  public async getCustomerDcbSummary(customerId: number): Promise<
    | (Partial<CustomerDcbSummary> & {
        customerName: string;
        totalEarnedRewards: number;
        promotionalCoins: number;
        normalCoins: number;
        totalSpentCoins: number;
      })
    | null
  > {
    const customer = await CustomerService.getCustomer({ customerId });

    const customerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId });

    if (!customerDcbSummary) {
      throw new UnProcessableException(`One View summary not found!`);
    }

    const [customerBalance, spentCoins] = await Promise.all([
      RewardsService.getCustomerRewardsBalance(customerId),
      CustomerWalletService.getCustomerCoinsSpent(customerId),
    ]);

    const customerDcbSummaryDetails = customerDcbSummary.toObject();
    return {
      ...customerDcbSummaryDetails,
      customerName: customer.fullName,
      totalEarnedRewards: (customerBalance?.coins ?? 0) + (customerBalance?.promoCoins ?? 0),
      promotionalCoins: customerBalance?.promoCoins ?? 0,
      normalCoins: customerBalance?.coins ?? 0,
      totalSpentCoins: (spentCoins?.coins ?? 0) + (spentCoins?.promotionalCoins ?? 0),
    };
  }

  public async getCustomerDcbSummaryTimeline(
    payload: GetCustomerDcbSummaryTimelineType,
  ): Promise<AdminCustomerDcbSummaryTimelineType[] | null> {
    const { customerId, timelineType, page, limit } = payload;
    await CustomerService.getCustomer({ customerId });

    if (timelineType === DcbCustomerSummaryTimelineEnum.UPGRADE_LIMIT) {
      return DcbTimeline.query()
        .pojo<AdminCustomerDcbSummaryTimelineType>()
        .select([
          `${DcbTimeline.queryColumn('eventName')} as event`,
          `${DcbTimeline.queryColumn('createdAt')} as createdAt`,
        ])
        .whereIn('eventName', DcbSpenseWebhookEventTypeEnumMapping[timelineType])
        .andWhere('customerId', customerId)
        .orderBy('createdAt', 'desc')
        .paginate(page ?? 1, limit ?? 10);
    }

    return CustomerDcbSummaryTimeline.query()
      .pojo<{
        event: DcbSpenseEventNameEnum;
        createdAt: DateTime;
        creditUtilization?: number;
      }>()
      .select([
        ` event as event`,
        `${CustomerDcbSummaryTimeline.queryColumn('createdAt')} as createdAt`,
        Database.raw(
          `(${CustomerDcbSummaryTimeline.queryColumn('eventData')} ->> 'creditUtilization') as "creditUtilization"`,
        ),
      ])
      .where({ customerId, type: timelineType })
      .orderBy('createdAt', 'desc')
      .paginate(page ?? 1, limit ?? 10);
  }
}

export default new AdminService();
