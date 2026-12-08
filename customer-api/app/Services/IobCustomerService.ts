import Event from '@ioc:Adonis/Core/Event';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import CredilioApi from 'App/Libraries/CredilioApi';
import CardManagement from 'App/Libraries/Lenders/IOB/CardManagement';
import IobService from 'App/Libraries/Lenders/IOB/CoreBanking/index';
import ISGService from 'App/Libraries/Lenders/IOB/ISG/index';
import NttService from 'App/Libraries/Lenders/IOB/NTT/index';
import IobVCIPService from 'App/Libraries/Lenders/IOB/VCIP';
import RazorPayService from 'App/Libraries/RazorPay/index';
import VerifySignatureService from 'App/Libraries/RazorPay/VerifySignature';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobCustomerTimeline from 'App/Models/IobCustomerTimeline';
import Mobile from 'App/Models/Mobile';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { isFdRefundEligibleError } from 'App/Libraries/Lenders/IOB/IobRefundableErrors';
import CustomerService from 'App/Services/CustomerService';
import { CreditCardJourneyTypeEnum, CustomerScreenEnum, NovioLenderEnum } from 'Contracts/enums/Customer';
import ReferEarnService from './ReferEarnService';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import {
  CustomerTypeEnum,
  IobApiStepEnum,
  IobEmploymentTypeEnum,
  IobFdVariationEnum,
  IobQueueLogStepEnum,
  IobStatusEnum,
  IobSubStatusEnum,
  PaymentStatusResponseEnum,
  IOBVKycStatusEnum,
  IOBVkycTargetEnum,
} from 'Contracts/enums/Iob';
import {
  AdditionalInformationResponseType,
  AddressDetailsResponseType,
  AddressType,
  CustomerSummaryResponseType,
  EmailDetailsResponseType,
  EmploymentDetailsResponseType,
  IobLenderMasterDataType,
  IobPincodeMasterDataType,
  NameOnCardResponseType,
  NomineeDetailsResponseType,
  PanDetailsResponseType,
  PaymentResponseType,
  PersonalInformationResponseType,
  RazorpayOrderResponseType,
  SocialStatusResponseType,
  IOBVkycStatusResponseType,
  IOBVKycAgentWorkingHour,
  IOBVKycAgentScheduleSlot,
} from 'Contracts/types/Iob';
import {
  RazorpayFailureDetailsType,
  RazorpayFailureReasonEnum,
  RazorpayFailureReasonMapping,
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
  RazorpayPaymentStatusEnum,
} from 'Contracts/enums/Razorpay';
import { DateTime } from 'luxon';
import CustomerRegistrationService from './CustomerRegistrationService';
import IobMasterService from './IobMasterService';
import { CapturedPaymentStatusToIobSubStatusMap, PaymentStatusToIobSubStatusMap } from 'Contracts/constants/Iob';
import CreditCardLeadService from './CreditCardLeadService';
import IobWebhookQueue from 'App/Queues/IobWebhookQueue';
import IobWebhookLog from 'App/Models/IobWebhookLog';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import Redis from '@ioc:Adonis/Addons/Redis';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import IobFixedDepositMaster from 'App/Models/IobFixedDepositMaster';
import Utils from 'App/Utils/Utils';
import razorpayConfig from '../../config/razorpay';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import Ratio from 'App/Utils/Ratio';
import { LeadAttributionType } from 'Contracts/types/Customer';

class IobCustomerService {
  private readonly NATIONAL_HOLIDAYS = new Set(['01-26', '05-01', '08-15', '10-02']);

  private readonly SCHEDULE_CONFIG: {
    workingdays: {
      workingHours: string;
      startHour: number;
      endHour: number;
      slotDefinitions: { hour: number; value: string }[];
    };
  } = {
    workingdays: {
      workingHours: '8:00 AM - 12:00 AM',
      startHour: 8,
      endHour: 0,
      slotDefinitions: [
        { hour: 8, value: '08:00 AM - 11:00 AM' },
        { hour: 11, value: '11:00 AM - 02:00 PM' },
        { hour: 14, value: '02:00 PM - 05:00 PM' },
        { hour: 17, value: '05:00 PM - 08:00 PM' },
        { hour: 20, value: '08:00 PM - 12:00 AM' },
      ],
    },
  };

  private readonly WORKING_HOURS: IOBVKycAgentWorkingHour[] = [
    {
      key: 'All days',
      value: this.SCHEDULE_CONFIG.workingdays.workingHours,
    },
  ];

  private readonly HOLIDAY_MESSAGE = {
    title: 'Video KYC agents will be available Tomorrow',
    subTitle: 'Today is a national holiday, Please try again tomorrow',
  };

  private readonly NON_WORKING_HOURS_MESSAGE = {
    title: 'Video KYC agents will be available in a few hours',
    subTitle: 'Currently it is non-working hours, Please try again during working hours',
  };

  public async storeTermsAndConditionsAcceptance(
    authUser: Mobile,
    appVersion: string,
  ): Promise<{ screen: CustomerScreenEnum }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    let iobCustomerDetail = await IobCustomerDetail.findBy('customerId', customer.id);
    const iobEnhancementRolloutVersionOrGreater = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION,
    );
    if (iobCustomerDetail) {
      return {
        screen: iobEnhancementRolloutVersionOrGreater
          ? CustomerScreenEnum.IOB_EMAIL_SCREEN
          : CustomerScreenEnum.IOB_PAN_SCREEN,
      };
    }

    iobCustomerDetail = await IobCustomerDetail.validateCreate({
      customerId: customer.id,
      code: customer.code,
      mobile: authUser.mobile,
      status: iobEnhancementRolloutVersionOrGreater ? IobStatusEnum.REGISTRATION : IobStatusEnum.KYC_STAGE,
      subStatus: iobEnhancementRolloutVersionOrGreater
        ? IobSubStatusEnum.DROPPED_AT_EMAIL_SCREEN
        : IobSubStatusEnum.DROPPED_AT_PAN_SCREEN,
      termsAndConditionDate: DateTime.now(),
      creditCardVariant: SecuredCreditCardVariantEnum.IOB_PLATINUM,
    });

    try {
      await IobCustomerDetailsNovio.validateCreate({
        id: iobCustomerDetail.id,
        customerId: customer.id,
        code: customer.code,
        mobile: authUser.mobile,
        status: iobCustomerDetail.status,
        subStatus: iobCustomerDetail.subStatus,
        creditCardVariant: SecuredCreditCardVariantEnum.IOB_PLATINUM,
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_CREATE,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: customer.id },
      });
    }

    await IobCustomerTimeline.validateCreate({
      customerId: customer.id,
      status: IobStatusEnum.REGISTRATION,
      subStatus: IobSubStatusEnum.DROPPED_AT_TNC_SCREEN,
      iobCustomerDetailId: iobCustomerDetail.id,
    });

    await IobCustomerTimeline.validateCreate({
      customerId: customer.id,
      status: iobEnhancementRolloutVersionOrGreater ? IobStatusEnum.REGISTRATION : IobStatusEnum.KYC_STAGE,
      subStatus: iobEnhancementRolloutVersionOrGreater
        ? IobSubStatusEnum.DROPPED_AT_EMAIL_SCREEN
        : IobSubStatusEnum.DROPPED_AT_PAN_SCREEN,
      iobCustomerDetailId: iobCustomerDetail.id,
    });

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_JOURNEY_STARTED,
      mixpanelEventName: MixPanelEventsEnum.MP_JOURNEY_STARTED,
      appsFlyEventName: AppsFlyerEventEnum.APF_JOURNEY_STARTED,
      eventData: {
        customerId: customer.id,
        iobJourneyType: 'App',
        creditCardJourneyType: CreditCardJourneyTypeEnum.IOB,
      },
    });

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_TERMS,
      mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_TERMS,
      eventData: {
        customerId: customer.id,
        screenName: CustomerScreenEnum.IOB_TNC_SCREEN,
      },
    });

    await IobHelper.sendApiEvent({
      appsFlyEventName: AppsFlyerEventEnum.APF_BANKING_ONBOARDING_ACCOUNT,
      eventData: {
        customerId: customer.id,
        iobJourneyType: 'App',
        creditCardJourneyType: CreditCardJourneyTypeEnum.IOB,
      },
    });

    if (Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION)) {
      return {
        screen: CustomerScreenEnum.IOB_EMAIL_SCREEN,
      };
    }
    return {
      screen: CustomerScreenEnum.IOB_PAN_SCREEN,
    };
  }

  public async getEmail(authUser: Mobile): Promise<EmailDetailsResponseType> {
    const { customer, iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }
    if (!iobCustomerDetail) {
      throw new UnProcessableException('IOB customer detail not found');
    }

    return {
      email: customer.email ?? null,
    };
  }

  public async storeEmail(authUser: Mobile, data: { email: string }): Promise<{ screen: CustomerScreenEnum }> {
    const { customer, iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }
    if (!iobCustomerDetail) {
      throw new UnProcessableException('IOB customer detail not found');
    }

    const iobCustomerByEmail = await IobCustomerDetail.findBy('email', data.email);
    if (iobCustomerByEmail && iobCustomerByEmail.mobile !== authUser.mobile) {
      throw new UnProcessableException('Email already in use by another customer');
    }

    await Customer.validateUpdate(customer.id, { email: data.email });

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        email: data.email,
      },
      {
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.DROPPED_AT_PAN_SCREEN,
      },
    );

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.EMAIL_SELECTION_SUCCESS,
      mixpanelEventName: MixPanelEventsEnum.EMAIL_SELECTION_SUCCESS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        screenName: CustomerScreenEnum.IOB_EMAIL_SCREEN,
        email: data.email,
        cardName: iobCustomerDetail.cardName,
      },
    });

    return {
      screen: CustomerScreenEnum.IOB_PAN_SCREEN,
    };
  }

  public async getPanDetails(authUser: Mobile): Promise<PanDetailsResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomerDetail = await IobCustomerDetail.findBy('customerId', customer.id);
    let isPanVerified = !!customer.panVerificationSource;

    let storedPanValidationErrors: null | Record<string, string[]> = null;
    if (iobCustomerDetail?.meta?.panValidationError) {
      isPanVerified = false;
      storedPanValidationErrors = iobCustomerDetail.meta.panValidationError.reduce(
        (acc, curr) => {
          if (curr.field && curr.message) {
            acc[curr.field] = acc[curr.field] ?? [];
            acc[curr.field].push(curr.message);
          }
          return acc;
        },
        {} as Record<string, string[]>,
      );
    }

    return {
      pan: customer.pan ?? null,
      birthDate: customer.birthDate ? (customer.birthDate as DateTime).toFormat('yyyy-MM-dd') : null,
      fullName: customer.fullName ?? null,
      isPanVerified,
      errors: storedPanValidationErrors,
    };
  }

  public async validateAndStorePanDetails(
    authUser: Mobile,
    appVersion: string,
    data: { pan: string; fullName: string; birthDate: string },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { customer, iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (iobCustomerDetail.subStatus !== IobSubStatusEnum.DROPPED_AT_PAN_SCREEN) {
      await IobCustomerTimeline.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.DROPPED_AT_PAN_SCREEN,
      });
    }

    const nameParts = CustomerRegistrationService.validateAndParseFullName(data.fullName);

    if (!customer.panVerificationSource) {
      const shouldUpdatePan = data.pan !== customer.pan;
      const shouldUpdateFullName = data.fullName !== customer.fullName;
      const shouldUpdateBirthDate =
        !customer.birthDate || data.birthDate !== (customer.birthDate as DateTime).toFormat('yyyy-MM-dd');
      if (shouldUpdatePan || shouldUpdateFullName || shouldUpdateBirthDate) {
        await Customer.validateUpdate(customer.id, {
          ...(shouldUpdatePan ? { pan: data.pan } : {}),
          ...(shouldUpdateFullName ? { fullName: data.fullName, lastName: nameParts?.lastName } : {}),
          ...(shouldUpdateBirthDate ? { birthDate: DateTime.fromFormat(data.birthDate, 'yyyy-MM-dd') } : {}),
        });

        await customer.refresh();
      }
    }

    const isCredilioLeadCreated = !!iobCustomerDetail.credilioLeadId;

    let credilioLeadId: number | undefined = iobCustomerDetail.credilioLeadId;
    let iobLeadResponseData: Record<string, unknown> | undefined;
    let attributionSnapshot: LeadAttributionType | undefined;

    if (!isCredilioLeadCreated) {
      const response = await CreditCardLeadService.newIobLead({
        customer,
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.PAN_DETAILS_SUBMITTED,
        creditCardVariant: iobCustomerDetail.creditCardVariant as SecuredCreditCardVariantEnum,
      });

      credilioLeadId = response.data?.leadId;
      attributionSnapshot = response.attributionSnapshot;

      if (response.data) {
        iobLeadResponseData = response.data as Record<string, unknown>;

        const customerLeadData = {
          customerId: customer.id,
          sourceType: response.data?.sourceType,
          organizationName: response.data?.organizationName ?? '',
          channelName: response.data?.channelName ?? '',
          assignedAdvisor: response.data?.assignedAdvisor ?? '',
        };

        Event.emit('clevertap:iob_lead_source', {
          ...customerLeadData,
          step: CleverTapEventEnum.IOB_LEAD_SOURCE,
        });

        Event.emit('mixpanel:iob_lead_source', {
          ...customerLeadData,
          step: MixPanelEventsEnum.IOB_LEAD_SOURCE,
        });
      }

      await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.IOB, iobCustomerDetail.id);
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        pan: data.pan,
        fullName: data.fullName,
        lastName: nameParts?.lastName as string,
        birthDate: DateTime.fromFormat(data.birthDate, 'yyyy-MM-dd'),
        ...(credilioLeadId ? { credilioLeadId } : {}),
        meta: Object.assign(iobCustomerDetail.meta ?? {}, {
          customerPrecheckInitiatedAt: DateTime.now(),
          customerPrecheckCompletedAt: null,
          ...(attributionSnapshot ? { leadAttributions: { ...attributionSnapshot } } : {}),
        }),
      },
      {
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.PAN_DETAILS_SUBMITTED,
        additionalLeadData: isCredilioLeadCreated
          ? {
              fullName: customer.fullName,
              lastName: customer?.lastName,
              pan: customer.pan,
            }
          : undefined,
      },
    );

    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        pan: data.pan,
        fullName: data.fullName,
        ...(credilioLeadId ? { credilioLeadId } : {}),
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_PAN_DETAILS,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta ?? {}, {
          customerPrecheckInitiatedAt: DateTime.now(),
          customerPrecheckCompletedAt: null,
          ...(attributionSnapshot ? { leadAttributions: { ...attributionSnapshot } } : {}),
        }),
      ),
    });

    if (iobLeadResponseData) {
      await CreditCardLeadService.updateLeadTrackingMeta('iob', customer.id, iobLeadResponseData);
    }

    Event.emit('iob:customer_precheck', {
      customerId: customer.id,
      iobCustomerDetailId: iobCustomerDetail.id,
      step: IobQueueLogStepEnum.CUSTOMER_PRECHECK,
      appVersion,
    });

    return {
      screen: CustomerScreenEnum.IOB_PROCESSING_SCREEN,
    };
  }

  public async requestAadhaarOtp(
    authUser: Mobile,
    data: { aadhaar: string; email?: string },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (data.email) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, { email: data.email });

      await IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.EMAIL_SELECTION_SUCCESS,
        mixpanelEventName: MixPanelEventsEnum.EMAIL_SELECTION_SUCCESS,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          screenName: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
          email: data.email,
          cardName: iobCustomerDetail.cardName,
        },
      });
    }

    await IobService.handleAadhaarOtp(iobCustomerDetail, { aadhaar: data.aadhaar });

    return {
      screen: CustomerScreenEnum.IOB_AADHAAR_OTP_SCREEN,
    };
  }

  public async verifyAadhaarOtp(authUser: Mobile, data: { otp: string }): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    await IobService.handleAadhaarOtpEkyc(iobCustomerDetail, { otp: data.otp });

    await iobCustomerDetail.refresh();
    const screen =
      iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
        ? CustomerScreenEnum.IOB_FD_SCREEN_V2
        : CustomerScreenEnum.IOB_FD_SCREEN;

    return { screen };
  }

  public async selectFdAmount(
    authUser: Mobile,
    data: { fdAmount: number; merchantType?: RazorpayMidSourceEnum },
  ): Promise<{ screen: CustomerScreenEnum; razorpayKeyId?: string }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    await this.validateLatestOrder(iobCustomerDetail);

    const diffInDays = iobCustomerDetail.meta?.aadhaarSuccessAt
      ? DateTime.now().diff(DateTime.fromISO(iobCustomerDetail.meta.aadhaarSuccessAt.toString()), 'days').days
      : null;

    if (diffInDays && diffInDays >= 10 && !iobCustomerDetail.meta?.fdRetrycount) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, {
            aadhaarSuccessAt: null,
            customerPrecheckInitiatedAt: null,
            customerPrecheckCompletedAt: null,
          }),
        },
        {
          status: IobStatusEnum.TIMELINE_EXCEEDED,
          subStatus: IobSubStatusEnum.INITIATE_NEW_APPLICATION,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta ?? {}, {
            aadhaarSuccessAt: null,
            customerPrecheckInitiatedAt: null,
            customerPrecheckCompletedAt: null,
          }),
        ),
      });

      return { screen: CustomerScreenEnum.IOB_TIMELINE_EXCEEDED_SCREEN };
    }

    if (data.fdAmount % 500 !== 0) {
      throw new UnProcessableException('FD amount must be in multiples of ₹500');
    }

    if (iobCustomerDetail.subStatus !== IobSubStatusEnum.DROPPED_AT_FD_SCREEN) {
      await IobCustomerTimeline.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
      });
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, {
          fdAmount: data.fdAmount,
          initialFdAmount: iobCustomerDetail.meta?.initialFdAmount ?? String(data.fdAmount),
          merchantType: data.merchantType,
        }),
      },
      {
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.DROPPED_AT_BANK_ACCOUNT_DETAILS,
      },
    );

    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        fdAmount: data.fdAmount,
        meta: IobHelper.buildNovioMeta(iobCustomerDetail.meta ?? {}),
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_FD_AMOUNT,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }

    await iobCustomerDetail.refresh();
    const merchantType = data.merchantType ?? RazorpayMidSourceEnum.TPV_VERIFICATION;

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.FD_SELECTION_SUCCESS,
      mixpanelEventName: MixPanelEventsEnum.FD_SELECTION_SUCCESS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        screenName:
          iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
            ? CustomerScreenEnum.IOB_FD_SCREEN_V2
            : CustomerScreenEnum.IOB_FD_SCREEN,
        fdAmount: data.fdAmount,
        cardName: iobCustomerDetail.cardName,
        paymentFlow: merchantType,
      },
    });

    const screen =
      merchantType === RazorpayMidSourceEnum.TPV_VERIFICATION
        ? CustomerScreenEnum.IOB_BANK_ACCOUNT_BOTTOM_SHEET
        : CustomerScreenEnum.IOB_PAYMENT_CONFIRMATION_BOTTOM_SHEET;

    return {
      screen,
      razorpayKeyId: razorpayConfig[merchantType].keyId,
    };
  }

  public async verifyBankAccount(
    authUser: Mobile,
    data: { accountHolderName: string; accountNumber: string; ifscCode: string },
  ): Promise<Partial<{ status: 'SUCCESS' | 'PENDING'; screen: CustomerScreenEnum }>> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    await this.validateLatestOrder(iobCustomerDetail);

    return NttService.verifyBankAccount(iobCustomerDetail, data);
  }

  public async createRazorpayOrder(authUser: Mobile): Promise<RazorpayOrderResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    const bankAccountNumber = iobCustomerDetail.meta?.bankAccountNumber;
    const bankIfscCode = iobCustomerDetail.meta?.bankIfscCode;
    const bankAccountHolderName = iobCustomerDetail.meta?.bankAccountHolderName;
    const fdAmount = iobCustomerDetail.meta?.fdAmount;
    const merchantType = iobCustomerDetail.meta?.merchantType ?? RazorpayMidSourceEnum.TPV_VERIFICATION;

    if (!fdAmount) {
      throw new UnProcessableException('FD amount not found for the customer, please select FD amount again.');
    }

    if (
      merchantType === RazorpayMidSourceEnum.TPV_VERIFICATION &&
      !(bankAccountNumber && bankIfscCode && bankAccountHolderName)
    ) {
      throw new UnProcessableException(
        'Bank account details are incomplete, please verify bank account details before proceeding to payment.',
      );
    }

    const lockKey = `iob_create_order:${iobCustomerDetail.id}`;
    const acquired = await Redis.set(lockKey, '1', 'EX', 15, 'NX');

    if (!acquired) {
      throw new UnProcessableException('Another order creation is in progress. Please try again shortly.');
    }

    try {
      await this.validateLatestOrder(iobCustomerDetail);

      const { orderId } = await RazorPayService.createOrder(iobCustomerDetail, {
        source: merchantType,
        amount: fdAmount,
        accountHolderName: bankAccountHolderName,
        accountNumber: bankAccountNumber,
        ifscCode: bankIfscCode,
      });

      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {},
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.PAYMENT_INITIATED,
        },
      );

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        screenName: CustomerScreenEnum.IOB_PAYMENT_REDIRECTION_SCREEN,
        paymentFlow: merchantType,
      };

      IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_PAYMENT_INITIATED,
        mixpanelEventName: MixPanelEventsEnum.IOB_PAYMENT_INITIATED,
        eventData,
      });

      IobHelper.sendApiEvent({
        appsFlyEventName: AppsFlyerEventEnum.APF_BANKING_ONBOARDING_PAYMENT_REQUEST,
        eventData: {
          ...eventData,
          cardName: iobCustomerDetail.cardName,
        },
      });

      return {
        orderId,
        amount: fdAmount * 100,
        currency: 'INR',
        name: iobCustomerDetail.fullName,
        mobile: iobCustomerDetail.mobile,
        email: iobCustomerDetail.email,
        razorpayKeyId: razorpayConfig[merchantType].keyId,
      };
    } finally {
      await Redis.del(lockKey);
    }
  }

  public async getPersonalInformation(authUser: Mobile): Promise<PersonalInformationResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      email: iobCustomerDetail?.email ?? null,
      maritalStatus: iobCustomerDetail?.maritalStatus ?? null,
      spouseName: iobCustomerDetail?.spouseName ?? null,
      gender: iobCustomerDetail?.gender ?? null,
      customerType: iobCustomerDetail?.customerType,
    };
  }

  public async storePersonalInformation(
    authUser: Mobile,
    data: { maritalStatus: string; spouseName: string; gender: GenderEnum },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        maritalStatus: data.maritalStatus,
        spouseName: data.spouseName || null,
        gender: data.gender,
      },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus:
          iobCustomerDetail.customerType === CustomerTypeEnum.NTB
            ? IobSubStatusEnum.DROPPED_AT_EMPLOYMENT_DETAILS_SCREEN
            : IobSubStatusEnum.DROPPED_AT_ADDITIONAL_INFORMATION_SCREEN,
      },
    );

    return {
      screen:
        iobCustomerDetail.customerType === CustomerTypeEnum.NTB
          ? CustomerScreenEnum.IOB_EMPLOYMENT_DETAILS_SCREEN
          : CustomerScreenEnum.IOB_ADDITIONAL_INFO_SCREEN,
    };
  }

  public async getEmploymentDetails(authUser: Mobile): Promise<EmploymentDetailsResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    const hasMonthlySalary = iobCustomerDetail.monthlySalary !== undefined && iobCustomerDetail.monthlySalary !== null;
    const hasAnnualIncome = iobCustomerDetail.annualIncome !== undefined && iobCustomerDetail.annualIncome !== null;

    let annualIncome = iobCustomerDetail.annualIncome;
    if (!hasAnnualIncome && hasMonthlySalary) {
      annualIncome = iobCustomerDetail.monthlySalary * 12;
    }

    return {
      employmentType: iobCustomerDetail.employmentType ?? null,
      monthlySalary: iobCustomerDetail.monthlySalary ?? null,
      annualIncome: annualIncome,
    };
  }

  public async storeEmploymentDetails(
    authUser: Mobile,
    appVersion: string,
    data: {
      employmentType: IobEmploymentTypeEnum;
      monthlySalary?: number;
      annualIncome?: number;
    },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    const isNewApp = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2,
    );

    const monthlySalaryEmploymentTypes = [
      IobEmploymentTypeEnum.SALARIED,
      IobEmploymentTypeEnum.HOUSEWIFE,
      IobEmploymentTypeEnum.RETIRED,
      IobEmploymentTypeEnum.UNEMPLOYED,
    ];

    if (isNewApp) {
      // Annual income for all employment types
      if (data.annualIncome === undefined) {
        throw new ValidationException(false, {
          annualIncome: ['Annual income is required'],
        });
      }
    } else {
      // Old app validation
      if (monthlySalaryEmploymentTypes.includes(data.employmentType) && data.monthlySalary === undefined) {
        throw new ValidationException(false, {
          monthlySalary: ['Monthly salary is required'],
        });
      }

      if (data.employmentType === IobEmploymentTypeEnum.SELF_EMPLOYED && data.annualIncome === undefined) {
        throw new ValidationException(false, {
          annualIncome: ['Annual income is required'],
        });
      }
    }

    const monthlySalary =
      isNewApp && data.annualIncome !== undefined ? Math.round(data.annualIncome / 12) : data.monthlySalary;

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        employmentType: data.employmentType,
        monthlySalary,
        annualIncome: data.annualIncome,
      },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.DROPPED_AT_ADDITIONAL_INFORMATION_SCREEN,
      },
    );

    return {
      screen: CustomerScreenEnum.IOB_ADDITIONAL_INFO_SCREEN,
    };
  }

  public async getAdditionalInformation(authUser: Mobile): Promise<AdditionalInformationResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      fatherName: iobCustomerDetail?.fatherName ?? null,
      motherName: iobCustomerDetail?.motherName ?? null,
      highestQualification: iobCustomerDetail?.highestQualification ?? null,
      customerType: iobCustomerDetail?.customerType,
    };
  }

  public async storeAdditionalInformation(
    authUser: Mobile,
    data: { fatherName: string; motherName: string; highestQualification: string },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        fatherName: data.fatherName,
        motherName: data.motherName,
        highestQualification: data.highestQualification,
      },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus:
          iobCustomerDetail.customerType === CustomerTypeEnum.NTB
            ? IobSubStatusEnum.DROPPED_AT_RELIGION_SCREEN
            : IobSubStatusEnum.DROPPED_AT_ADDRESS_SCREEN,
      },
    );

    return {
      screen:
        iobCustomerDetail.customerType === CustomerTypeEnum.NTB
          ? CustomerScreenEnum.IOB_RELIGION_SCREEN
          : CustomerScreenEnum.IOB_ADDRESS_SCREEN,
    };
  }

  public async getReligion(authUser: Mobile): Promise<{ religion: string | null }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      religion: iobCustomerDetail?.religion ?? null,
    };
  }

  public async storeReligion(authUser: Mobile, data: { religion: string }): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      { religion: data.religion },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.DROPPED_AT_CASTE_SCREEN,
      },
    );

    return {
      screen: CustomerScreenEnum.IOB_CASTE_SCREEN,
    };
  }

  public async getSocialStatus(authUser: Mobile): Promise<SocialStatusResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      socialStatus: iobCustomerDetail?.socialStatus ?? null,
    };
  }

  public async storeSocialStatus(
    authUser: Mobile,
    data: { socialStatus: string },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      { socialStatus: data.socialStatus },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.DROPPED_AT_ADDRESS_SCREEN,
      },
    );

    return {
      screen: CustomerScreenEnum.IOB_ADDRESS_SCREEN,
    };
  }

  public async getAddressDetails(authUser: Mobile): Promise<AddressDetailsResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      permanentAddress: iobCustomerDetail?.permanentAddress ?? null,
      communicationAddress: iobCustomerDetail?.communicationAddress ?? null,
      customerType: iobCustomerDetail?.customerType,
    };
  }

  public async storeAddressDetails(
    authUser: Mobile,
    data: { permanentAddress: AddressType; communicationAddress: AddressType },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    const permanentAddressData = await IobMasterService.getPincodeData(data.permanentAddress.pincode as string);
    const communicationAddressData = await IobMasterService.getPincodeData(data.communicationAddress.pincode as string);

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        permanentAddress: {
          ...data.permanentAddress,
          city: iobCustomerDetail.permanentAddress?.city ?? permanentAddressData?.city,
          state: iobCustomerDetail.permanentAddress?.state ?? permanentAddressData?.state,
        },
        communicationAddress: {
          ...data.communicationAddress,
          city: communicationAddressData?.city ?? '',
          state: communicationAddressData?.state ?? '',
        },
      },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus:
          iobCustomerDetail.customerType === CustomerTypeEnum.NTB
            ? IobSubStatusEnum.DROPPED_AT_REVIEW_SCREEN
            : IobSubStatusEnum.DROPPED_AT_NOMINEE_SCREEN,
      },
    );

    return {
      screen:
        iobCustomerDetail.customerType === CustomerTypeEnum.NTB
          ? CustomerScreenEnum.IOB_REVIEW_SCREEN
          : CustomerScreenEnum.IOB_NOMINEE_SCREEN,
    };
  }

  public async applicationDetails(
    authUser: Mobile,
    appVersion: string,
    data: {
      fatherName: string;
      employmentType: IobEmploymentTypeEnum;
      monthlySalary?: number;
      annualIncome?: number;
    },
  ): Promise<{ status?: boolean; screen?: CustomerScreenEnum; isVkycWebEnabled?: boolean }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    const isNewApp = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2,
    );

    const monthlySalaryEmploymentTypes = [
      IobEmploymentTypeEnum.SALARIED,
      IobEmploymentTypeEnum.HOUSEWIFE,
      IobEmploymentTypeEnum.RETIRED,
      IobEmploymentTypeEnum.UNEMPLOYED,
    ];

    if (isNewApp) {
      // Annual income for all employment types
      if (data.annualIncome === undefined) {
        throw new ValidationException(false, {
          annualIncome: ['Annual income is required'],
        });
      }
    } else {
      // Old app validation
      if (monthlySalaryEmploymentTypes.includes(data.employmentType) && data.monthlySalary === undefined) {
        throw new ValidationException(false, {
          monthlySalary: ['Monthly salary is required'],
        });
      }

      if (data.employmentType === IobEmploymentTypeEnum.SELF_EMPLOYED && data.annualIncome === undefined) {
        throw new ValidationException(false, {
          annualIncome: ['Annual income is required'],
        });
      }
    }

    // Derive monthly salary from annual income to maintain backward compatibility
    // with existing service logic.
    const monthlySalary =
      isNewApp && data.annualIncome !== undefined ? Math.round(data.annualIncome / 12) : data.monthlySalary;

    const detailsChanged =
      data.fatherName !== iobCustomerDetail.fatherName ||
      data.employmentType !== iobCustomerDetail.employmentType ||
      monthlySalary !== iobCustomerDetail.monthlySalary ||
      data.annualIncome !== iobCustomerDetail.annualIncome;

    if (!detailsChanged) {
      return {
        status: true,
        isVkycWebEnabled: true,
      };
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      fatherName: data.fatherName,
      employmentType: data.employmentType,
      monthlySalary,
      annualIncome: data.annualIncome,
    });

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_APPLICATION_DETAILS_UPDATED,
      mixpanelEventName: MixPanelEventsEnum.IOB_APPLICATION_DETAILS_UPDATED,
      eventData: {
        customerId: iobCustomerDetail.customerId,
      },
    });

    return {
      status: true,
      isVkycWebEnabled: true,
    };
  }

  public async getCustomerSummary(authUser: Mobile): Promise<CustomerSummaryResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    const hasMonthlySalary = iobCustomerDetail.monthlySalary !== undefined && iobCustomerDetail.monthlySalary !== null;
    const hasAnnualIncome = iobCustomerDetail.annualIncome !== undefined && iobCustomerDetail.annualIncome !== null;

    let annualIncome = iobCustomerDetail.annualIncome;
    if (!hasAnnualIncome && hasMonthlySalary) {
      annualIncome = iobCustomerDetail.monthlySalary * 12;
    }

    return {
      fatherName: iobCustomerDetail?.fatherName ?? null,
      email: iobCustomerDetail?.email ?? null,
      employmentType: iobCustomerDetail?.employmentType ?? null,
      monthlySalary: iobCustomerDetail?.monthlySalary ?? null,
      annualIncome: annualIncome ?? null,
      permanentAddress: iobCustomerDetail?.permanentAddress ?? null,
      communicationAddress: iobCustomerDetail?.communicationAddress ?? null,
    };
  }

  public async submitSummary(authUser: Mobile): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {},
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.DROPPED_AT_NOMINEE_SCREEN,
      },
    );

    return {
      screen: CustomerScreenEnum.IOB_NOMINEE_SCREEN,
    };
  }

  public async getNomineeDetails(authUser: Mobile): Promise<NomineeDetailsResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return {
      nomineeFullName: iobCustomerDetail?.nomineeFullName ?? null,
      nomineeBirthDate: iobCustomerDetail?.nomineeBirthDate?.toFormat('yyyy-MM-dd') ?? null,
      relationshipWithNominee: iobCustomerDetail?.relationshipWithNominee ?? null,
      nomineeAddress: iobCustomerDetail?.nomineeAddress ?? null,
    };
  }

  public async storeNomineeDetails(
    authUser: Mobile,
    data: {
      nomineeFullName: string;
      nomineeBirthDate: string;
      relationshipWithNominee: string;
      nomineeAddress: AddressType;
    },
  ): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    const addressLine = data.nomineeAddress?.addressLine1;

    const nomineePincodeData = await IobMasterService.getPincodeData(data.nomineeAddress.pincode as string);

    const splitAddress = this.splitAddressLine(addressLine as string);

    const nomineeAddress: AddressType & { fullAddress: string } = {
      fullAddress: addressLine ?? '',
      addressLine1: splitAddress?.line1,
      addressLine2: splitAddress?.line2,
      city: nomineePincodeData?.city ?? '',
      state: nomineePincodeData?.state ?? '',
      pincode: data.nomineeAddress?.pincode ?? '',
    };

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        nomineeFullName: data.nomineeFullName,
        nomineeBirthDate: DateTime.fromFormat(data.nomineeBirthDate, 'yyyy-MM-dd'),
        relationshipWithNominee: data.relationshipWithNominee,
        nomineeAddress,
      },
      {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.DROPPED_AT_NAME_ON_CARD_SCREEN,
      },
    );

    return {
      screen: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
    };
  }

  public async getNameOnCard(authUser: Mobile): Promise<NameOnCardResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);
    const firstName = iobCustomerDetail?.firstName;
    const lastName = iobCustomerDetail?.lastName;

    let nameOnCard: string | null = null;
    if (firstName && lastName) {
      const fullName = `${firstName} ${lastName}`;
      if (fullName.length <= 19) {
        nameOnCard = fullName;
      }
    }

    return { nameOnCard: iobCustomerDetail?.nameOnCard ?? nameOnCard };
  }

  public async storeNameOnCard(authUser: Mobile, nameOnCard: string): Promise<{ screen: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      nameOnCard,
    });

    if (iobCustomerDetail.customerType === CustomerTypeEnum.NTB) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, {
            ntbVerificationInitiatedAt: DateTime.now(),
            ntbVerificationCompletedAt: null,
          }),
        },
        {
          status: IobStatusEnum.PERSONAL_DETAILS,
          subStatus: IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta ?? {}, {
            ntbVerificationInitiatedAt: DateTime.now(),
            ntbVerificationCompletedAt: null,
          }),
        ),
      });

      Event.emit('iob:ntb_profile_check', {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobQueueLogStepEnum.NTB_PROFILE_CHECK,
      });
    } else {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, {
            etbVerificationInitiatedAt: DateTime.now(),
            etbVerificationCompletedAt: null,
          }),
        },
        {
          status: IobStatusEnum.APPLICATION_SUBMITTED,
          subStatus: IobSubStatusEnum.APPLICATION_DECISION_PENDING,
        },
      );

      Event.emit('iob:process_etb_customer', {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobQueueLogStepEnum.PROCESS_ETB_CUSTOMER,
      });
    }

    return {
      screen: CustomerScreenEnum.IOB_PROCESSING_SCREEN,
    };
  }

  public async checkScreen(
    customer: Customer,
    appVersion?: string,
  ): Promise<{ screen: CustomerScreenEnum; errorMessage?: string; showEmail?: boolean; rejectionMessage?: string }> {
    const iobCustomerDetail = await IobCustomerDetail.query()
      .where('customerId', customer.id)
      .orderBy('id', 'desc')
      .first();

    if (!iobCustomerDetail) {
      return { screen: CustomerScreenEnum.IOB_TNC_SCREEN };
    }

    const { status, subStatus } = iobCustomerDetail;

    if (status === IobStatusEnum.CARD_ISSUED) {
      return {
        screen: CustomerScreenEnum.IOB_CARD_APPROVED_SCREEN,
      };
    }

    if (status === IobStatusEnum.APPLICATION_REJECTED) {
      const rejectionMessageMap: Partial<Record<IobSubStatusEnum, string>> = {
        [IobSubStatusEnum.ETCC_CUSTOMER]: `This journey is for new IOB Credit Card customers, so we can’t process your request here.\n\nGood news: You are eligible for other novio Credit Cards. Explore our range and find the card that's right for you.`,
      };
      return {
        screen: CustomerScreenEnum.IOB_REJECTION_SCREEN,
        rejectionMessage:
          rejectionMessageMap[subStatus as IobSubStatusEnum] ??
          'Your application was not successful at this time. You may reapply in the future, and our team will be happy to guide you through the process.',
      };
    }

    const subStatusToScreenMap: Record<IobSubStatusEnum, CustomerScreenEnum> = {
      [IobSubStatusEnum.DROPPED_AT_TNC_SCREEN]: CustomerScreenEnum.IOB_TNC_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_EMAIL_SCREEN]: CustomerScreenEnum.IOB_EMAIL_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_PAN_SCREEN]: CustomerScreenEnum.IOB_PAN_SCREEN,
      [IobSubStatusEnum.PAN_DETAILS_SUBMITTED]: CustomerScreenEnum.IOB_PROCESSING_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY]: CustomerScreenEnum.IOB_PAN_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_AADHAAR_SCREEN]: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_AADHAAR_OTP_SCREEN]: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_FD_SCREEN]: CustomerScreenEnum.IOB_FD_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_BANK_ACCOUNT_DETAILS]: CustomerScreenEnum.IOB_FD_SCREEN,
      [IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED]: CustomerScreenEnum.IOB_FD_SCREEN,
      [IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN]: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
      [IobSubStatusEnum.BANK_VERIFICATION_RETRY]: CustomerScreenEnum.IOB_FD_SCREEN,
      [IobSubStatusEnum.PAYMENT_INITIATED]: CustomerScreenEnum.IOB_PAYMENT_PROCESSING_SCREEN,
      [IobSubStatusEnum.PAYMENT_PROCESSING]: CustomerScreenEnum.IOB_PAYMENT_PROCESSING_SCREEN,
      [IobSubStatusEnum.PAYMENT_SUCCESSFUL]: CustomerScreenEnum.IOB_PAYMENT_PROCESSING_SCREEN,
      [IobSubStatusEnum.PAYMENT_FAILED_CUSTOMER_TO_RETRY]: CustomerScreenEnum.IOB_PAYMENT_PROCESSING_SCREEN,
      [IobSubStatusEnum.PAYMENT_REFUNDED]: CustomerScreenEnum.IOB_PAYMENT_PROCESSING_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_PERSONAL_INFORMATION_SCREEN]: CustomerScreenEnum.IOB_PERSONAL_INFO_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_EMPLOYMENT_DETAILS_SCREEN]: CustomerScreenEnum.IOB_EMPLOYMENT_DETAILS_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_ADDITIONAL_INFORMATION_SCREEN]: CustomerScreenEnum.IOB_ADDITIONAL_INFO_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_ADDRESS_SCREEN]: CustomerScreenEnum.IOB_ADDRESS_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_RELIGION_SCREEN]: CustomerScreenEnum.IOB_RELIGION_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_CASTE_SCREEN]: CustomerScreenEnum.IOB_CASTE_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_REVIEW_SCREEN]: CustomerScreenEnum.IOB_REVIEW_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_NOMINEE_SCREEN]: CustomerScreenEnum.IOB_NOMINEE_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_NAME_ON_CARD_SCREEN]: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
      [IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED]: CustomerScreenEnum.IOB_PROCESSING_SCREEN,
      [IobSubStatusEnum.NAME_ON_CARD_RETRY]: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
      [IobSubStatusEnum.DROPPED_AT_VKYC_SCREEN]: CustomerScreenEnum.IOB_VKYC_SCREEN,
      [IobSubStatusEnum.VKYC_IN_PROGRESS]: CustomerScreenEnum.IOB_VKYC_SCREEN,
      [IobSubStatusEnum.VKYC_DECISION_PENDING]: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      [IobSubStatusEnum.RETRY_VKYC]: CustomerScreenEnum.IOB_VKYC_RETRY_SCREEN,
      [IobSubStatusEnum.VKYC_REJECT]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.APPLICATION_DECISION_PENDING]: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      [IobSubStatusEnum.ETB_CUSTOMER]: CustomerScreenEnum.IOB_PROCESSING_SCREEN,

      [IobSubStatusEnum.AML_REJECT]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.HIGH_RISK_REJECT]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.FRAUD_ACCOUNT]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.NEGATIVE_LIST]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.INCOMPLETE_KYC_DETAILS]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
      [IobSubStatusEnum.REDO_FD_PAYMENT]: CustomerScreenEnum.IOB_FD_PAYMENT_EXPIRED_SCREEN,
      [IobSubStatusEnum.INITIATE_NEW_APPLICATION]: CustomerScreenEnum.IOB_TIMELINE_EXCEEDED_SCREEN,
      [IobSubStatusEnum.ETCC_CUSTOMER]: CustomerScreenEnum.IOB_REJECTION_SCREEN,
    };

    const technicalErrorSubStatuses = [
      IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY,
      IobSubStatusEnum.NAME_ON_CARD_RETRY,
    ];

    let errorMessage: string | undefined;

    if (technicalErrorSubStatuses.includes(subStatus as IobSubStatusEnum)) {
      errorMessage = 'Something went wrong! Please try again.';
    }

    const screen = subStatusToScreenMap[subStatus as IobSubStatusEnum];

    const iobEnhancementRolloutVersionOrGreater = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION,
    );

    if (screen === CustomerScreenEnum.IOB_VKYC_RETRY_SCREEN && iobEnhancementRolloutVersionOrGreater) {
      return { screen: CustomerScreenEnum.IOB_VKYC_SCREEN, errorMessage, showEmail: false };
    }

    if (
      screen === CustomerScreenEnum.IOB_PAN_SCREEN &&
      iobCustomerDetail.email === null &&
      iobEnhancementRolloutVersionOrGreater
    ) {
      return { screen: CustomerScreenEnum.IOB_EMAIL_SCREEN, errorMessage };
    }

    if (
      screen === CustomerScreenEnum.IOB_AADHAAR_SCREEN &&
      iobCustomerDetail.email === null &&
      iobEnhancementRolloutVersionOrGreater
    ) {
      return { screen, errorMessage, showEmail: true };
    }

    if (screen === CustomerScreenEnum.IOB_FD_SCREEN) {
      const fdVariationScreen = await this.resolveFdVariationScreen(iobCustomerDetail, appVersion);
      return { screen: fdVariationScreen };
    }

    return { screen, errorMessage, showEmail: false };
  }

  private async resolveFdVariationScreen(
    iobCustomerDetail: IobCustomerDetail,
    appVersion?: string,
  ): Promise<CustomerScreenEnum> {
    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2)) {
      return CustomerScreenEnum.IOB_FD_SCREEN;
    }

    return iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
      ? CustomerScreenEnum.IOB_FD_SCREEN_V2
      : CustomerScreenEnum.IOB_FD_SCREEN;
  }

  public async initiateVkyc(
    authUser: Mobile,
  ): Promise<{ vkycUrl?: string; vkycTarget?: IOBVkycTargetEnum; screen?: CustomerScreenEnum }> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED ||
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED
    ) {
      return { screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN };
    }

    const vkycLinkGeneratedAt = iobCustomerDetail.meta?.vkycLinkGeneratedAt
      ? DateTime.fromISO(iobCustomerDetail.meta.vkycLinkGeneratedAt.toString())
      : null;

    let vkycTarget = iobCustomerDetail.meta?.vkycTarget ?? null;
    if (!vkycTarget) {
      vkycTarget = Utils.getRatio({
        ratioOfA: Ratio.IOB_KYC_WEBVIEW_BROWSER_RATIO,
        valueOfA: IOBVkycTargetEnum.BROWSER,
        valueOfB: IOBVkycTargetEnum.WEBVIEW,
      });
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, {
          vkycTarget,
        }),
      });
    }

    if (vkycLinkGeneratedAt) {
      const daysSinceVkycLinkGenerated = DateTime.now().diff(vkycLinkGeneratedAt, 'days').days;

      if (daysSinceVkycLinkGenerated <= 3 && iobCustomerDetail.meta?.vkycUrl) {
        return {
          vkycUrl: iobCustomerDetail.meta.vkycUrl,
          vkycTarget,
        };
      }
    }
    const isInitiated = !iobCustomerDetail.meta?.vkycInitiatedAt;

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta ?? {}, {
        isVkycInitiated: true,
        ...(isInitiated
          ? { vkycInitiatedAt: DateTime.now(), vkycRetryCount: 0 }
          : { vkycRetryDate: DateTime.now(), vkycRetryCount: (iobCustomerDetail.meta?.vkycRetryCount ?? 0) + 1 }),
      }),
    });
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta ?? {}, {
          vkycInitiatedAt: DateTime.now(),
        }),
      ),
    });

    await IobVCIPService.handleVkycData(iobCustomerDetail);

    const { vkycUrl: url } = await IobVCIPService.callVkycAuth(iobCustomerDetail);
    return {
      vkycUrl: url,
      vkycTarget,
    };
  }

  public async verifyPayment(
    authUser: Mobile,
    data: {
      orderId: string;
      paymentId: string;
      signature: string;
    },
  ): Promise<PaymentResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    const latestOrder = await IobRazorpayOrder.query()
      .where({ iobCustomerDetailId: iobCustomerDetail.id })
      .orderBy('createdAt', 'desc')
      .first();

    const razorpayOrder = await RazorPayService.findOrderByOrderId(data.orderId);

    if (!razorpayOrder || razorpayOrder.iobCustomerDetailId !== iobCustomerDetail.id) {
      throw new UnProcessableException('Order not found');
    }

    if (latestOrder && latestOrder.id !== razorpayOrder.id) {
      throw new UnProcessableException('Something went wrong with payment status check. Please try again later.');
    }

    const paymentOptions = {
      isTpvEnabled: Utils.IOB_SHOW_TPV_PAYMENT,
      isUpiEnabled: Utils.IOB_SHOW_UPI_PAYMENT,
      isUpiIntentEnabled: Utils.IOB_LOAD_UPI_IN_APP,
    };

    // If already refunded (any stage of refund))
    if (razorpayOrder.refundStatus) {
      return {
        screen: null,
        status: PaymentStatusResponseEnum.FAILED,
        transactionId: razorpayOrder.id,
        failureDetails: this.resolveFailureDetails({ fdAmount: iobCustomerDetail.meta?.fdAmount }),
        ...paymentOptions,
      };
    }

    // already paid
    if (razorpayOrder.orderStatus === RazorpayOrderStatusEnum.PAID) {
      return {
        screen: CustomerScreenEnum.IOB_PERSONAL_INFO_SCREEN,
        status: PaymentStatusResponseEnum.SUCCESS,
        transactionId: razorpayOrder.id,
        ...paymentOptions,
      };
    }

    // verify signature
    const verifyService = new VerifySignatureService(razorpayOrder.source);
    const isSignatureVerified = verifyService.verifyPaymentSignature({
      orderId: data.orderId,
      paymentId: data.paymentId,
      signature: data.signature,
    });

    if (!isSignatureVerified) {
      throw new UnProcessableException('Invalid payment signature');
    }

    // fetch payment status
    const { status: paymentStatus, errorReason } = await RazorPayService.fetchPaymentStatus({
      source: razorpayOrder.source,
      orderId: data.orderId,
      paymentId: data.paymentId,
      customerId: iobCustomerDetail.customerId,
      iobRazorpayOrderId: razorpayOrder.id,
      iobCustomerDetailId: iobCustomerDetail.id,
      isSignatureVerified,
    });

    if (paymentStatus === RazorpayPaymentStatusEnum.REFUNDED) {
      await this.updateIobCustomerPaymentStatus(iobCustomerDetail, RazorpayPaymentStatusEnum.FAILED, razorpayOrder.id);
      return {
        screen: null,
        status: PaymentStatusResponseEnum.FAILED,
        transactionId: razorpayOrder.id,
        failureDetails: this.resolveFailureDetails({ fdAmount: iobCustomerDetail.meta?.fdAmount }),
        ...paymentOptions,
      };
    }

    // derive order status
    const newOrderStatus =
      paymentStatus === RazorpayPaymentStatusEnum.CAPTURED
        ? RazorpayOrderStatusEnum.PAID
        : paymentStatus === RazorpayPaymentStatusEnum.FAILED
        ? RazorpayOrderStatusEnum.FAILED
        : RazorpayOrderStatusEnum.CREATED;

    //  Prevent overwrite of final states
    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', razorpayOrder.id)
      .whereNotIn('orderStatus', [
        RazorpayOrderStatusEnum.PAID,
        RazorpayOrderStatusEnum.FAILED,
        RazorpayOrderStatusEnum.EXPIRED,
      ])
      .update({ orderStatus: newOrderStatus });

    if (updatedRows > 0) {
      await this.updateIobCustomerPaymentStatus(iobCustomerDetail, paymentStatus, razorpayOrder.id, errorReason);

      if (paymentStatus === RazorpayPaymentStatusEnum.CAPTURED) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_PAYMENT_COMPLETED,
          status: 'success',
          attributes: {
            customerId: iobCustomerDetail.customerId,
            orderId: razorpayOrder.orderId,
          },
        });
      }
    }

    // Re-read the order so the response reflects the persisted state, not the live gateway status
    const currentOrder = await IobRazorpayOrder.query().where('id', razorpayOrder.id).first();
    const finalOrderStatus = currentOrder?.orderStatus ?? razorpayOrder.orderStatus;
    const finalRefundStatus = currentOrder?.refundStatus ?? razorpayOrder.refundStatus;

    const isSuccess = finalOrderStatus === RazorpayOrderStatusEnum.PAID && !finalRefundStatus;
    const isFailed =
      finalOrderStatus === RazorpayOrderStatusEnum.FAILED ||
      finalOrderStatus === RazorpayOrderStatusEnum.EXPIRED ||
      (finalOrderStatus === RazorpayOrderStatusEnum.PAID && !!finalRefundStatus);

    return {
      screen: isSuccess ? CustomerScreenEnum.IOB_PERSONAL_INFO_SCREEN : null,
      status: isSuccess
        ? PaymentStatusResponseEnum.SUCCESS
        : isFailed
        ? PaymentStatusResponseEnum.FAILED
        : PaymentStatusResponseEnum.IN_PROCESS,
      transactionId: razorpayOrder.id,
      failureDetails: isFailed
        ? this.resolveFailureDetails({ errorReason, fdAmount: iobCustomerDetail.meta?.fdAmount })
        : undefined,
      ...paymentOptions,
    };
  }

  public splitAddressLine(address: string, maxLineLength = 45): { line1: string; line2: string } {
    if (!address?.trim()) {
      return { line1: '', line2: '' };
    }

    const trimmed = address.trim();

    // Case 1: Address ≤ maxLineLength → split roughly in half
    if (trimmed.length <= maxLineLength) {
      const mid = Math.floor(trimmed.length / 2);

      const before = trimmed.lastIndexOf(' ', mid);
      const after = trimmed.indexOf(' ', mid);

      let splitIndex = mid;

      if (before !== -1) {
        splitIndex = before;
      }
      if (after !== -1 && after - mid < mid - before) {
        splitIndex = after;
      }

      return {
        line1: trimmed.slice(0, splitIndex).trim(),
        line2: trimmed.slice(splitIndex).trim(),
      };
    }

    // Case 2: Address > maxLineLength → split near maxLineLength
    const breakChars = [', ', ' - ', '; ', ' ', ',', '-'];
    let splitIndex = -1;

    for (const char of breakChars) {
      const searchArea = trimmed.slice(0, maxLineLength + char.length);
      const idx = searchArea.lastIndexOf(char);

      if (idx > 0) {
        splitIndex = idx + char.length;
        break;
      }
    }

    if (splitIndex === -1) {
      splitIndex = maxLineLength;
    }

    let line1 = trimmed.slice(0, splitIndex).trim();
    let line2 = trimmed.slice(splitIndex).trim();

    if (line1.length > maxLineLength) {
      line1 = line1.slice(0, maxLineLength);
    }

    if (line2.length > maxLineLength) {
      line2 = line2.slice(0, maxLineLength);
    }

    return { line1, line2 };
  }

  private async validateLatestOrder(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const latestOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('id', 'desc')
      .first();

    if (!latestOrder) {
      return;
    }

    if (latestOrder.orderStatus === RazorpayOrderStatusEnum.CREATED) {
      const {
        status: paymentStatus,
        isRefunded,
        errorReason,
      } = await RazorPayService.fetchOrderPayments({
        source: latestOrder.source,
        orderId: latestOrder.orderId,
        customerId: latestOrder.customerId,
        iobRazorpayOrderId: latestOrder.id,
        iobCustomerDetailId: latestOrder.iobCustomerDetailId,
      });

      const resolvedStatus =
        paymentStatus === RazorpayPaymentStatusEnum.CAPTURED || isRefunded
          ? RazorpayOrderStatusEnum.PAID
          : paymentStatus === RazorpayPaymentStatusEnum.FAILED
          ? RazorpayOrderStatusEnum.FAILED
          : RazorpayOrderStatusEnum.CREATED;

      const [updatedRows] = await IobRazorpayOrder.query()
        .where('id', latestOrder.id)
        .whereNotIn('orderStatus', [
          RazorpayOrderStatusEnum.PAID,
          RazorpayOrderStatusEnum.FAILED,
          RazorpayOrderStatusEnum.EXPIRED,
        ])
        .update({ orderStatus: resolvedStatus });

      if (updatedRows === 0 && !isRefunded) {
        throw new UnProcessableException('Something went wrong with payment status check. Please try again.');
      }

      // If refunded, fetchOrderPayments already marked the order PAID + refundStatus PROCESSED
      // itself, so our own guarded update above was correctly blocked (updatedRows === 0).

      await this.updateIobCustomerPaymentStatus(iobCustomerDetail, paymentStatus, latestOrder.id, errorReason);

      if (resolvedStatus === RazorpayOrderStatusEnum.CREATED) {
        throw new UnProcessableException(
          `We couldn't complete your previous payment request. Please return to the home page and continue your journey from there`,
        );
      }

      if (resolvedStatus === RazorpayOrderStatusEnum.PAID && !isRefunded) {
        throw new UnProcessableException(
          `You have already completed your FD payment. Please return to the home page and continue your journey from there`,
        );
      }

      // FAILED or refunded → allow retry
      return;
    }

    if (latestOrder.orderStatus === RazorpayOrderStatusEnum.PAID && !latestOrder.refundStatus) {
      if (iobCustomerDetail.status === IobStatusEnum.FD_PAYMENT) {
        await this.updateIobCustomerPaymentStatus(
          iobCustomerDetail,
          RazorpayPaymentStatusEnum.CAPTURED,
          latestOrder.id,
        );
      }
      throw new UnProcessableException(
        `You have already completed your FD payment. Please return to the home page and continue your journey from there`,
      );
    }
  }

  private async getIobCustomerDetail(customerId: number): Promise<IobCustomerDetail> {
    const iobCustomerDetail = await IobCustomerDetail.query()
      .where('customerId', customerId)
      .orderBy('id', 'desc')
      .first();

    if (!iobCustomerDetail) {
      throw new UnProcessableException('IOB customer details not found.');
    }

    return iobCustomerDetail;
  }

  private resolveFailureDetails({
    errorReason,
    fdAmount,
  }: {
    errorReason?: string;
    fdAmount?: number;
  }): RazorpayFailureDetailsType {
    const details =
      RazorpayFailureReasonMapping[errorReason ?? RazorpayFailureReasonEnum.DEFAULT] ??
      RazorpayFailureReasonMapping[RazorpayFailureReasonEnum.DEFAULT];
    return {
      ...details,
      retryAmount: details.retryAmount ?? fdAmount,
    };
  }

  private async getCustomerWithIobDetail(
    authUser: Mobile,
  ): Promise<{ customer: Customer; iobCustomerDetail: IobCustomerDetail }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomerDetail = await this.getIobCustomerDetail(customer.id);
    return { customer, iobCustomerDetail };
  }

  public async getLenderMasterData(
    type?: string,
    appVersion?: string,
  ): Promise<IobLenderMasterDataType[] | Record<string, IobLenderMasterDataType[]>> {
    const LenderMasterService = (await import('./LenderMasterService')).default;

    if (type) {
      return LenderMasterService.getByType(type.toUpperCase(), appVersion);
    }
    return LenderMasterService.getAllGroupedByType(appVersion);
  }

  public async getIobPincodeData(pincode: string): Promise<IobPincodeMasterDataType | null> {
    const IobMasterService = (await import('./IobMasterService')).default;
    return IobMasterService.getPincodeData(pincode);
  }

  public async checkPaymentStatus(authUser: Mobile): Promise<PaymentResponseType> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    // Get latest order
    const order = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('createdAt', 'desc')
      .first();

    if (!order) {
      throw new UnProcessableException('Razorpay order not found.');
    }

    const paymentOptions = {
      isTpvEnabled: Utils.IOB_SHOW_TPV_PAYMENT,
      isUpiEnabled: Utils.IOB_SHOW_UPI_PAYMENT,
      isUpiIntentEnabled: Utils.IOB_LOAD_UPI_IN_APP,
    };

    if (order.refundStatus) {
      return {
        screen: null,
        status: PaymentStatusResponseEnum.FAILED,
        transactionId: order.id,
        failureDetails: this.resolveFailureDetails({ fdAmount: iobCustomerDetail.meta?.fdAmount }),
        ...paymentOptions,
      };
    }

    // Already success → return
    if (order.orderStatus === RazorpayOrderStatusEnum.PAID) {
      return {
        screen: CustomerScreenEnum.IOB_PERSONAL_INFO_SCREEN,
        status: PaymentStatusResponseEnum.SUCCESS,
        transactionId: order.id,
        ...paymentOptions,
      };
    }

    // Get latest payment (for better timeout accuracy)
    const latestPayment = await IobRazorpayPayment.query()
      .where('iobRazorpayOrderId', order.id)
      .orderBy('createdAt', 'desc')
      .first();

    const baseTime = latestPayment?.createdAt ?? order.createdAt;
    const diffInSeconds = DateTime.local().diff(baseTime, 'seconds').seconds;

    // First 1 min → rely on webhook only
    // if (diffInSeconds < 60) {
    //   return {
    //     screen: null,
    //     status: PaymentStatusResponseEnum.IN_PROCESS,
    //     transactionId: order.id,
    //   };
    // }

    // Fetch latest from Razorpay
    const {
      status: paymentStatus,
      isRefunded,
      errorReason,
    } = await RazorPayService.fetchOrderPayments({
      source: order.source,
      orderId: order.orderId,
      customerId: order.customerId,
      iobRazorpayOrderId: order.id,
      iobCustomerDetailId: order.iobCustomerDetailId,
    });

    // Derive order status
    const newOrderStatus =
      paymentStatus === RazorpayPaymentStatusEnum.CAPTURED || isRefunded
        ? RazorpayOrderStatusEnum.PAID
        : paymentStatus === RazorpayPaymentStatusEnum.FAILED
        ? RazorpayOrderStatusEnum.FAILED
        : RazorpayOrderStatusEnum.CREATED;

    // Safe update to prevent overwrite of final states
    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', order.id)
      .whereNotIn('orderStatus', [
        RazorpayOrderStatusEnum.PAID,
        RazorpayOrderStatusEnum.FAILED,
        RazorpayOrderStatusEnum.EXPIRED,
      ])
      .update({ orderStatus: newOrderStatus });

    if (updatedRows > 0) {
      await this.updateIobCustomerPaymentStatus(iobCustomerDetail, paymentStatus, order.id, errorReason);
      if (paymentStatus === RazorpayPaymentStatusEnum.CAPTURED) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_PAYMENT_COMPLETED,
          status: 'success',
          attributes: {
            customerId: iobCustomerDetail.customerId,
            orderId: order.orderId,
          },
        });
      }
    } else if (isRefunded) {
      // Guard blocked our write because fetchOrderPayments already marked the order PAID +
      // refundStatus PROCESSED when it detected the refund.
      await this.updateIobCustomerPaymentStatus(iobCustomerDetail, RazorpayPaymentStatusEnum.FAILED, order.id);
    }

    // Re-read the order so the response reflects the persisted state, not the live gateway status
    const latestOrder = await IobRazorpayOrder.query().where('id', order.id).first();
    const finalOrderStatus = latestOrder?.orderStatus ?? order.orderStatus;
    const finalRefundStatus = latestOrder?.refundStatus ?? order.refundStatus;

    // UI response logic — a captured-then-refunded order is recorded as orderStatus PAID with
    // refundStatus set, so PAID alone doesn't mean success; treat any refund as a failure.
    const isSuccess = finalOrderStatus === RazorpayOrderStatusEnum.PAID && !finalRefundStatus;
    const isFailed =
      finalOrderStatus === RazorpayOrderStatusEnum.FAILED ||
      finalOrderStatus === RazorpayOrderStatusEnum.EXPIRED ||
      (finalOrderStatus === RazorpayOrderStatusEnum.PAID && !!finalRefundStatus);
    const isTimeoutExceeded = diffInSeconds > 2 * 60; // 2 minutes

    if (
      !isSuccess &&
      isTimeoutExceeded &&
      [RazorpayPaymentStatusEnum.CREATED, RazorpayPaymentStatusEnum.AUTHORIZED].includes(paymentStatus)
    ) {
      const [updatedRows] = await IobRazorpayOrder.query()
        .where('id', order.id)
        .whereNotIn('orderStatus', [
          RazorpayOrderStatusEnum.PAID,
          RazorpayOrderStatusEnum.FAILED,
          RazorpayOrderStatusEnum.EXPIRED,
        ])
        .update({ orderStatus: RazorpayOrderStatusEnum.EXPIRED });

      if (updatedRows > 0) {
        await this.updateIobCustomerPaymentStatus(
          iobCustomerDetail,
          RazorpayPaymentStatusEnum.FAILED,
          order.id,
          errorReason || RazorpayFailureReasonEnum.NOVIO_PAYMENT_TIMEOUT_EXCEEDED,
        );
      }

      return {
        screen: null,
        status: PaymentStatusResponseEnum.FAILED,
        transactionId: order.id,
        failureDetails: this.resolveFailureDetails({ errorReason, fdAmount: iobCustomerDetail.meta?.fdAmount }),
        ...paymentOptions,
      };
    }

    let responseStatus: PaymentStatusResponseEnum;

    if (isSuccess) {
      responseStatus = PaymentStatusResponseEnum.SUCCESS;
    } else if (isFailed || isRefunded) {
      responseStatus = PaymentStatusResponseEnum.FAILED;
    } else {
      responseStatus = PaymentStatusResponseEnum.IN_PROCESS;
    }

    return {
      screen: isSuccess ? CustomerScreenEnum.IOB_PERSONAL_INFO_SCREEN : null,
      status: responseStatus,
      transactionId: order.id,
      failureDetails:
        responseStatus === PaymentStatusResponseEnum.FAILED
          ? this.resolveFailureDetails({ errorReason, fdAmount: iobCustomerDetail.meta?.fdAmount })
          : undefined,
      ...paymentOptions,
    };
  }

  public async checkBankVerificationStatus(
    authUser: Mobile,
  ): Promise<Partial<{ status: 'SUCCESS' | 'PENDING' | 'FAILED'; screen: CustomerScreenEnum }>> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);

    return NttService.requeryTransaction(iobCustomerDetail);
  }

  public async createSession(authUser: Mobile, deviceId: string): Promise<{ mPinToken: string; requestToken: string }> {
    const response = await CardManagement.createSession(authUser, deviceId);
    return { ...response };
  }

  public async iobCustomerJourneyWebhook(
    webhookData: Record<string, unknown>,
  ): Promise<{ status: string; message: string; event_id: number; received_at: string }> {
    try {
      const iobWebhookLog = await IobWebhookLog.validateCreate({ response: webhookData, retryCount: 0 });
      await IobWebhookQueue.send(iobWebhookLog);
      return {
        status: 'success',
        message: 'Event received successfully',
        event_id: iobWebhookLog.id,
        received_at: DateTime.now().toISO(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new UnProcessableException('Cannot store the postback :: ', errorMessage);
    }
  }

  public async updateIobCustomerPaymentStatus(
    iobCustomerDetail: IobCustomerDetail,
    paymentStatus: RazorpayPaymentStatusEnum,
    iobRazorpayOrderId: number,
    errorReason?: string,
  ): Promise<void> {
    const order = await IobRazorpayOrder.find(iobRazorpayOrderId);

    const finalStatus = order?.refundStatus ? RazorpayPaymentStatusEnum.REFUNDED : paymentStatus;

    const customerType = iobCustomerDetail.customerType as CustomerTypeEnum;

    const paymentStatusMapping =
      finalStatus === RazorpayPaymentStatusEnum.CAPTURED
        ? CapturedPaymentStatusToIobSubStatusMap[customerType]
        : PaymentStatusToIobSubStatusMap[finalStatus];

    if (!paymentStatusMapping) {
      return;
    }

    const isSameStatusUpdate =
      iobCustomerDetail.status === paymentStatusMapping.status &&
      iobCustomerDetail.subStatus === paymentStatusMapping.subStatus;

    if (isSameStatusUpdate) {
      return;
    }

    const timelineEvents: Array<{
      status: IobStatusEnum;
      subStatus: IobSubStatusEnum;
    }> = [];

    const paymentFlow = order?.source ?? RazorpayMidSourceEnum.TPV_VERIFICATION;

    // Build timeline events based on payment status
    if (RazorpayPaymentStatusEnum.CAPTURED === finalStatus) {
      timelineEvents.push({
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.PAYMENT_SUCCESSFUL,
      });

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_PAYMENT_SUCCESSFUL,
        mixpanelEventName: MixPanelEventsEnum.IOB_PAYMENT_SUCCESSFUL,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          paymentFlow,
        },
      });

      IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.CT_PAYMENT_STATUS_SUCCESS,
        mixpanelEventName: MixPanelEventsEnum.MP_PAYMENT_STATUS_SUCCESS,
        appsFlyEventName: AppsFlyerEventEnum.APF_ONBOARDING_PAYMENT_STATUS_SUCCESS,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          cardName: iobCustomerDetail.cardName,
          screenName: CustomerScreenEnum.IOB_PAYMENT_SUCCESS_SCREEN,
          paymentFlow,
        },
      });
    }
    if (RazorpayPaymentStatusEnum.FAILED === finalStatus) {
      timelineEvents.push({
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.PAYMENT_FAILED_CUSTOMER_TO_RETRY,
      });

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        screenName:
          iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
            ? CustomerScreenEnum.IOB_FD_SCREEN_V2
            : CustomerScreenEnum.IOB_FD_SCREEN,
        errorReason: errorReason ?? RazorpayFailureReasonEnum.DEFAULT,
        paymentFlow,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_PAYMENT_FAILED,
        mixpanelEventName: MixPanelEventsEnum.IOB_PAYMENT_FAILED,
        eventData,
      });
    }
    if (RazorpayPaymentStatusEnum.REFUNDED === finalStatus) {
      timelineEvents.push({
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.PAYMENT_REFUNDED,
      });

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_PAYMENT_REFUNDED,
        mixpanelEventName: MixPanelEventsEnum.IOB_PAYMENT_REFUNDED,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          paymentFlow,
        },
      });
    }

    if ([RazorpayPaymentStatusEnum.CREATED, RazorpayPaymentStatusEnum.AUTHORIZED].includes(finalStatus)) {
      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_PAYMENT_PROCESSING,
        mixpanelEventName: MixPanelEventsEnum.IOB_PAYMENT_PROCESSING,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          paymentFlow,
        },
      });
    }

    // Update Credilio lead status if there are specific timeline events
    if (timelineEvents.length > 0 && iobCustomerDetail.credilioLeadId) {
      await CreditCardLeadService.updateIobApplicationStatus(
        iobCustomerDetail.customerId,
        iobCustomerDetail.credilioLeadId,
        {
          current: timelineEvents[0].status,
          subStatus: timelineEvents[0].subStatus,
        },
      );
    }

    timelineEvents.push({
      status: paymentStatusMapping.status,
      subStatus: paymentStatusMapping.subStatus,
    });

    const creditCardVariant =
      iobCustomerDetail.meta?.fdAmount && iobCustomerDetail.meta.fdAmount >= 25000
        ? SecuredCreditCardVariantEnum.IOB_SELECT
        : SecuredCreditCardVariantEnum.IOB_PLATINUM;

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      status: paymentStatusMapping.status,
      subStatus: paymentStatusMapping.subStatus,
      creditCardVariant,
      ...(finalStatus === RazorpayPaymentStatusEnum.CAPTURED
        ? { meta: Object.assign(iobCustomerDetail.meta ?? {}, { fdPaymentSuccessAt: DateTime.now() }) }
        : {}),
    });

    if (
      finalStatus === RazorpayPaymentStatusEnum.CAPTURED &&
      iobCustomerDetail.credilioLeadId &&
      iobCustomerDetail.meta?.fdAmount
    ) {
      await CredilioApi.updateSpenseFdAmount(
        iobCustomerDetail.customerId,
        iobCustomerDetail.credilioLeadId,
        iobCustomerDetail.meta.fdAmount,
      );
    }

    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        creditCardVariant,
        ...(finalStatus === RazorpayPaymentStatusEnum.CAPTURED ? { fdPaymentSuccessAt: DateTime.now() } : {}),
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_PAYMENT_STATUS,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }

    // Create all timeline events
    for (const event of timelineEvents) {
      await IobCustomerTimeline.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        status: event.status,
        subStatus: event.subStatus,
      });
    }

    // Final lead status update with the mapped status
    if (iobCustomerDetail.credilioLeadId) {
      await CreditCardLeadService.updateIobApplicationStatus(
        iobCustomerDetail.customerId,
        iobCustomerDetail.credilioLeadId,
        {
          current: paymentStatusMapping.status,
          subStatus: paymentStatusMapping.subStatus,
          creditCardVariant,
        },
      );
    }
  }

  public async initiateRefund(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const latestOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('id', 'desc')
      .first();

    if (!latestOrder) {
      return;
    }

    if (latestOrder.refundStatus) {
      return;
    }

    const capturedPayment = await IobRazorpayPayment.query()
      .where('iobRazorpayOrderId', latestOrder.id)
      .andWhere('status', RazorpayPaymentStatusEnum.CAPTURED)
      .orderBy('id', 'desc')
      .first();

    if (!capturedPayment) {
      return;
    }

    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', latestOrder.id)
      .whereNull('refundStatus')
      .update({ refundStatus: RazorpayOrderRefundStatusEnum.INITIATED });

    if (updatedRows === 0) {
      return;
    }

    await iobCustomerDetail.refresh();

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta ?? {}, {
        isRefundInitiated: true,
        refundInitiatedAt: DateTime.now(),
      }),
    });

    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        isRefundInitiated: true,
        refundInitiatedAt: DateTime.now(),
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_REFUND_INITIATED,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }

    try {
      await RazorPayService.createRefund({
        source: latestOrder.source,
        paymentId: capturedPayment.paymentId,
        customerId: iobCustomerDetail.customerId,
        iobRazorpayOrderId: capturedPayment.iobRazorpayOrderId,
        iobRazorpayPaymentId: capturedPayment.id,
        iobCustomerDetailId: iobCustomerDetail.id,
        reason: 'timeline expiry',
      });
    } catch (error) {
      await IobRazorpayOrder.query()
        .where('id', latestOrder.id)
        .update({ refundStatus: RazorpayOrderRefundStatusEnum.FAILED });
    }
  }

  public async checkAndHandleFdPaymentExpiry(
    iobCustomerDetail: IobCustomerDetail,
  ): Promise<{ screen: CustomerScreenEnum } | null> {
    const isEligibleForRefund = this.isLeadEligibleForRefund(iobCustomerDetail);
    if (!isEligibleForRefund) {
      return null;
    }

    const latestOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('id', 'desc')
      .first();

    if (latestOrder?.refundStatus) {
      return {
        screen:
          iobCustomerDetail.subStatus === IobSubStatusEnum.REDO_FD_PAYMENT
            ? CustomerScreenEnum.IOB_FD_PAYMENT_EXPIRED_SCREEN
            : CustomerScreenEnum.IOB_TIMELINE_EXCEEDED_SCREEN,
      };
    }

    const fdPaymentSuccessAt = iobCustomerDetail.meta?.fdPaymentSuccessAt
      ? DateTime.fromISO(iobCustomerDetail.meta.fdPaymentSuccessAt.toString())
      : null;

    if (!fdPaymentSuccessAt) {
      return null;
    }

    const daysSinceFdPayment = DateTime.now().diff(fdPaymentSuccessAt, 'days').days;

    if (daysSinceFdPayment <= 5) {
      return null;
    }

    const fdRetrycount = iobCustomerDetail.meta?.fdRetrycount ?? 0;

    if (fdRetrycount <= 3) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, {
            fdRetrycount: fdRetrycount + 1,
            lastFdPaymentSuccessAt: fdPaymentSuccessAt,
            fdPaymentSuccessAt: null,
            vkycLinkGeneratedAt: null,
            vkycUrl: null,
          }),
        },
        {
          status: IobStatusEnum.FD_TIMELINE_EXPIRED,
          subStatus: IobSubStatusEnum.REDO_FD_PAYMENT,
        },
      );

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { fdPaymentSuccessAt: null });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_FD_EXPIRY_REDO,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta ?? {}, {
            fdRetrycount: fdRetrycount + 1,
            lastFdPaymentSuccessAt: fdPaymentSuccessAt,
            vkycLinkGeneratedAt: null,
            vkycUrl: null,
          }),
        ),
      });

      await this.initiateRefund(iobCustomerDetail);

      return {
        screen: CustomerScreenEnum.IOB_FD_PAYMENT_EXPIRED_SCREEN,
      };
    } else {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, {
            fdRetrycount: 0,
            lastFdPaymentSuccessAt: fdPaymentSuccessAt,
            fdPaymentSuccessAt: null,
            vkycLinkGeneratedAt: null,
            vkycUrl: null,
            customerPrecheckInitiatedAt: null,
            customerPrecheckCompletedAt: null,
          }),
        },
        {
          status: IobStatusEnum.TIMELINE_EXCEEDED,
          subStatus: IobSubStatusEnum.INITIATE_NEW_APPLICATION,
        },
      );

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { fdPaymentSuccessAt: null });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_FD_EXPIRY_TIMELINE_EXCEEDED,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta ?? {}, {
            fdRetrycount: 0,
            lastFdPaymentSuccessAt: fdPaymentSuccessAt,
            vkycLinkGeneratedAt: null,
            vkycUrl: null,
            customerPrecheckInitiatedAt: null,
            customerPrecheckCompletedAt: null,
          }),
        ),
      });

      await this.initiateRefund(iobCustomerDetail);

      return {
        screen: CustomerScreenEnum.IOB_TIMELINE_EXCEEDED_SCREEN,
      };
    }
  }

  private isLeadEligibleForRefund(iobCustomerDetail: IobCustomerDetail): boolean {
    if (iobCustomerDetail.customerType === CustomerTypeEnum.ETB) {
      return false;
    }

    if (
      iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED ||
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED
    ) {
      return false;
    }

    return true;
  }

  public async processApplicationSubmittedFdRefund(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    if (iobCustomerDetail.customerType === CustomerTypeEnum.ETB) {
      const inquireCifLog = await IobRequestResponseLog.query()
        .where({
          customerId: iobCustomerDetail.customerId,
          step: IobApiStepEnum.INQUIRE_CIF,
        })
        .orderBy('createdAt', 'desc')
        .first();

      const aadhaarNumber = inquireCifLog && inquireCifLog?.response?.aadhaarNo;

      if (aadhaarNumber && !(await this.isFdApplicationErrorRefundEligible(iobCustomerDetail.id))) {
        return;
      }
    } else {
      const isRefundEligible = await this.isFdApplicationErrorRefundEligible(iobCustomerDetail.id);
      if (!isRefundEligible) {
        return;
      }
    }

    await this.initiateRefund(iobCustomerDetail);

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      { rejectedDate: DateTime.now() },
      {
        status: IobStatusEnum.APPLICATION_REJECTED,
        subStatus: IobSubStatusEnum.INCOMPLETE_KYC_DETAILS,
      },
    );
  }

  private async isFdApplicationErrorRefundEligible(iobCustomerDetailId: number): Promise<boolean> {
    const latestLog = await IobRequestResponseLog.query()
      .where('iobCustomerDetailId', iobCustomerDetailId)
      .whereIn('step', [
        IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING,
        IobApiStepEnum.CREATE_CIF,
        IobApiStepEnum.LIEN_MARK,
        IobApiStepEnum.ISG_CARD_SETUP,
      ])
      .orderBy('id', 'desc')
      .first();

    if (!latestLog) {
      return false;
    }

    return isFdRefundEligibleError(latestLog.step as IobApiStepEnum, latestLog.response ?? null);
  }

  public async getFixedDepositMaster(authUser: Mobile, appVersion?: string): Promise<Record<string, unknown>> {
    const { iobCustomerDetail } = await this.getCustomerWithIobDetail(authUser);
    const screen = await this.resolveFdVariationScreen(iobCustomerDetail, appVersion);

    const iobFixedDepositMasters = await IobFixedDepositMaster.query()
      .where({
        isActive: true,
        screen,
      })
      .orderBy('order', 'asc');

    const fdOptions = iobFixedDepositMasters.map((fd) => ({
      id: fd.id,
      label: fd.label,
      amount: fd.amount,
      savingsText: fd.savingsText,
      tag: fd.tag,
      benefits: fd.benefits.points,
      fdRange: fd.fdRange,
    }));

    const defaultSelectedFdId =
      iobFixedDepositMasters.find((fd) => fd.isDefaultSelected)?.id ?? iobFixedDepositMasters[0]?.id;

    const data = {
      defaultSelectedFdId,
      interestRate: 6.25,
      creditLimitPercent: 90,
      isTpvEnabled: Utils.IOB_SHOW_TPV_PAYMENT,
      isUpiEnabled: Utils.IOB_SHOW_UPI_PAYMENT,
      isUpiIntentEnabled: Utils.IOB_LOAD_UPI_IN_APP,
      autoExpandBenefits: true,
      infoMessage: 'FD insured up to ₹5 lakh by RBI and will be renewed after 390 days.',
      header: {
        title: 'Choose your FD amount',
        subtitle: 'Higher FD amount gives more benefits',
      },
      fdOptions,
    };

    return data;
  }

  public async checkVkycStatus(authUser: Mobile): Promise<IOBVkycStatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    let isApproved = false;
    let isRejected = false;

    if (iobCustomerDetail) {
      isApproved = await this.isVkycSuccessful(iobCustomerDetail);
      if (isApproved) {
        return {
          status: IOBVKycStatusEnum.SUCCESS,
        };
      }

      isRejected = await this.isVkycRejected(iobCustomerDetail);
      if (isRejected) {
        return {
          status: IOBVKycStatusEnum.REJECTED,
        };
      }
    }

    if (iobCustomerDetail?.subStatus === IobSubStatusEnum.VKYC_IN_PROGRESS) {
      await IobVCIPService.handleVkycStatus(iobCustomerDetail);

      const updatedIobDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
      if (!updatedIobDetail) {
        throw new UnProcessableException('IOB customer details not found.');
      }

      const isApproved = await this.isVkycSuccessful(updatedIobDetail);

      if (isApproved) {
        const latestOrder = await IobRazorpayOrder.query()
          .where('iobCustomerDetailId', updatedIobDetail.id)
          .orderBy('id', 'desc')
          .first();

        if (latestOrder?.orderStatus !== RazorpayOrderStatusEnum.PAID) {
          throw new UnProcessableException(
            "We couldn't confirm your FD payment. Please contact support if the issue persists",
          );
        }

        if (latestOrder.refundStatus) {
          throw new UnProcessableException(
            'Your FD payment was refunded. Please contact support if the issue persists',
          );
        }

        await IobService.handleCreateCif(updatedIobDetail);
        await IobService.handleDepositAccountOpening(updatedIobDetail);
        await IobService.handleLienMark(updatedIobDetail);
        await ISGService.setupCard(updatedIobDetail, customer);
        return {
          status: IOBVKycStatusEnum.SUCCESS,
        };
      }

      const isRejected = await this.isVkycRejected(updatedIobDetail);

      if (isRejected) {
        return {
          status: IOBVKycStatusEnum.REJECTED,
        };
      }
    }
    const now = DateTime.now().setZone('Asia/Kolkata');

    if (this.isNationalHoliday(now)) {
      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_VKYC_AGENT_NOT_AVAILABLE,
        mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_AGENT_NOT_AVAILABLE,
        eventData: {
          customerId: iobCustomerDetail?.customerId,
          screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
          reason: 'National Holiday',
        },
      });
      return this.buildUnavailableResponse(this.HOLIDAY_MESSAGE, false, now);
    }

    if (this.isNonWorkingHours(now)) {
      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_VKYC_AGENT_NOT_AVAILABLE,
        mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_AGENT_NOT_AVAILABLE,
        eventData: {
          customerId: iobCustomerDetail?.customerId,
          screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
          reason: 'Non-working hours',
        },
      });
      return this.buildUnavailableResponse(this.NON_WORKING_HOURS_MESSAGE, true, now);
    }

    const meta = iobCustomerDetail?.meta;
    if (meta?.isVkycInitiated === true) {
      return {
        status: IOBVKycStatusEnum.RETRY,
        reason: 'Video KYC session not completed.',
      };
    }
    return {
      status: IOBVKycStatusEnum.START,
    };
  }

  private async isVkycSuccessful(iobCustomerDetail: IobCustomerDetail): Promise<boolean> {
    if (
      iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED &&
      iobCustomerDetail.subStatus === IobSubStatusEnum.APPLICATION_DECISION_PENDING
    ) {
      return true;
    }
    return false;
  }

  private async isVkycRejected(iobCustomerDetail: IobCustomerDetail): Promise<boolean> {
    if (iobCustomerDetail.status === IobStatusEnum.APPLICATION_REJECTED) {
      return true;
    }
    return false;
  }

  private buildUnavailableResponse(
    message: { title: string; subTitle: string },
    useTodaySchedule = false,
    date: DateTime,
  ): IOBVkycStatusResponseType {
    const slots = this.buildScheduleForDate(date, useTodaySchedule);

    return {
      status: IOBVKycStatusEnum.AGENT_NOT_AVAILABLE,
      IobAgentAvailability: {
        title: message.title,
        subTitle: message.subTitle,
        workingHours: this.WORKING_HOURS,
        slots,
      },
    };
  }

  private buildScheduleForDate(date: DateTime, useTodaySchedule = false): IOBVKycAgentScheduleSlot[] {
    const targetDate = useTodaySchedule ? date.startOf('day') : date.plus({ days: 1 }).startOf('day');

    return this.SCHEDULE_CONFIG.workingdays.slotDefinitions.map((slot) => {
      const slotDateTime = targetDate.set({ hour: slot.hour, minute: 0, second: 0, millisecond: 0 });
      return {
        dateTime: slotDateTime.toISO(),
        epoch: slotDateTime.toSeconds(),
        value: slot.value,
      };
    });
  }

  private isNationalHoliday(date: DateTime): boolean {
    return this.NATIONAL_HOLIDAYS.has(date.toFormat('MM-dd'));
  }

  private isNonWorkingHours(date: DateTime): boolean {
    const startTime = date.startOf('day').set({
      hour: this.SCHEDULE_CONFIG.workingdays.startHour,
      minute: 0,
      second: 0,
      millisecond: 0,
    });

    return date < startTime;
  }
}

export default new IobCustomerService();
