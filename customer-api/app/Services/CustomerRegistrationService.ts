import { AuthContract } from '@ioc:Adonis/Addons/Auth';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import Env from '@ioc:Adonis/Core/Env';
import Event from '@ioc:Adonis/Core/Event';
import Database, { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import Mobile from 'App/Models/Mobile';
import OtpService from 'App/Services/OtpService';
import { OtpType } from 'Contracts/enums/Otp';
import { AuthTokenResponseType } from 'Contracts/types/Auth';
import {
  CustomerRegistrationScreenMappings,
  CustomerRegistrationScreenMappingsV2,
} from 'Contracts/constants/CustomerRegistration';
import { BureauJourneyTypeEnum, BureauStatusEnum } from 'Contracts/enums/Core';
import {
  CustomerScreenEnum,
  CustomerStatusEnum,
  CustomerTypeEnum,
  PanVerificationSourceEnum,
  CreditCardJourneyTypeEnum,
  PanValidationFlowEnum,
  SecuredCardVariationEnum,
  CustomerDetailsCaptureTypeEnum,
  DiscoveryScreenSelectedLenderEnum,
} from 'Contracts/enums/Customer';
import Customer from 'App/Models/Customer';
import {
  CustomerDeviceDataRequestType,
  StatusSubStatusNextActionReturnType,
} from 'Contracts/types/CustomerRegistration';
import CredilioApiService from 'App/Libraries/CredilioApi';
import BureauReportService from './BureauReportService';
import CustomerDeviceService from './CustomerDeviceService';
import { CredilioCustomerProfileType } from 'App/Libraries/CredilioApi/contracts/types/CustomerProfile';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { AdminCustomerListRequestType } from './AdminService';
import CustomerApiToken from 'App/Models/CustomerApiToken';
import { CustomerType } from './AdminReportDownloadLogService';
import { getBureauReportIntervalConditions } from 'Contracts/constants/bureau';
import SpecialOffer from 'App/Models/SpecialOffer';
import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';
import { SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';
import SpecialOfferMobileMapping from 'App/Models/SpecialOfferMobileMapping';
import OfferBanner from 'App/Models/OfferBanner';
import DynamicBanner from 'App/Models/DynamicBanner';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerSimBindingService from './CustomerSimBindingService';
import NonCardedCustomerCtaService from './NonCardedCustomerCtaService';
import CustomerScreenViewService from './CustomerScreenViewService';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';
import {
  OldRegistrationStatusEnum,
  RegistrationScreenEnum,
  RegistrationStatusEnum,
} from 'Contracts/enums/CustomerRegistration';
import InternalException from 'App/Exceptions/InternalException';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import { HandleUnregisteredCustomerCleverTapEventType } from 'Contracts/types/CreditCard';
import CustomerService from './CustomerService';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import AppsFlyerQueue from 'App/Queues/AppsFlyerQueue';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import SbmSingularWebhookLog from 'App/Models/SbmSingularWebhookLog';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbSpenseSimBindingService from './DcbSpenseSimBindingService';
import AppsFlyerWebhookLog from 'App/Models/AppsFlyerWebhookLog';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { PAN_VERIFICATION_MAX_TRY_COUNT } from 'Contracts/constants/DcbSpense';
import { CredilioApiStatusEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import SbmVersion from 'App/Utils/SbmVersion';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import CredilioApi from 'App/Libraries/CredilioApi';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import DiscoverySessionService from './DiscoverySessionService';
import ReferralHistory from 'App/Models/ReferralHistory';
import SbmVisaMigrationService from './SbmVisaMigrationService';
import IobSimBindingService from './IobSimBindingService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import NovioUpiService from './Upi/NovioUpiService';

export type CustomerInformationType = {
  pan: string;
  fullName: string;
};

export type StorePanType = CustomerInformationType & {
  lastName?: string;
  middleName?: string;
  firstName?: string;
  fatherName?: string;
  isTermsAccepted: boolean;
};

export type StoreNameType = {
  fullName: string;
  lastName: string;
  middleName?: string;
  firstName: string;
  isTermsAccepted: boolean;
};

export type MobileWithHashType = {
  mobile: number;
  hash: string;
  status?: RegistrationStatusEnum;
  deviceData?: CustomerDeviceDataRequestType;
  utmOrgCode?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  deeplinkType?: OnboardingLenderDeeplinkAssignmentEnum;
  onboardingLenderDeeplinkAssignment?: OnboardingLenderDeeplinkAssignmentEnum;
  referralCode?: string;
  discoveryScreenSelectedLender?: LenderEnum | DiscoveryScreenSelectedLenderEnum;
};

export type CustomerDefaultResponseType = {
  id: number;
  action: StatusSubStatusNextActionReturnType;
  customerType?: CustomerTypeEnum;
};

export type RegistrationSuccessResponseType = CustomerDefaultResponseType & {
  customerId?: number;
  token?: string;
  type?: string;
  bureauRating?: string;
  novioCode?: string;
};

export type StorePanResponseType = CustomerDefaultResponseType & {
  fullName: string;
  firstName: string;
  lastName: string;
};

type CustomerRegistrationListRequestType = AdminCustomerListRequestType & {
  status?: Array<RegistrationStatusEnum | CustomerStatusEnum | OldRegistrationStatusEnum>;
};

export type CustomerLeadSbmAttributionMetaDetailsType = {
  credilioLeadId: number;
  novioId: string;
  trackerName: string;
  campaignName: string;
  subCampaignId: string;
  subCampaignName: string;
  publisherId: string;
  subPulisherId: string;
  eventSource: string;
  partner: string;
  mediaSource: string;
  channel: string;
  campaignId: string;
};

export type CustomerRegistrationListResponseType = {
  id: number;
  createdAt: DateTime;
  fullName: string;
  status: RegistrationStatusEnum | OldRegistrationStatusEnum;
};

export type DeeplinkLenderMappingReturnType = Record<
  string,
  {
    creditCardJourneyType: CreditCardJourneyTypeEnum;
    showSbm: boolean;
    showDcb: boolean;
    showIob: boolean;
    showYesBank: boolean;
    securedCardVariation: SecuredCardVariationEnum | null;
  }
>;

class CustomerRegistrationService {
  public async getCustomerRegistrationByMobile(mobile: number): Promise<CustomerRegistration | null> {
    return CustomerRegistration.query().where({ mobile }).orderBy('createdAt', 'desc').first();
  }

  public async checkExistingCustomer(mobile: number): Promise<{ captureFullName: boolean }> {
    const [customerRegistration, existingCustomer] = await Promise.all([
      CustomerRegistration.query().where({ mobile }).whereRaw(this.customerRegistrationValidityQuery).first(),
      Customer.query()
        .whereHas('mobile', (query) => query.where({ mobile }))
        .first(),
    ]);

    const captureFullName = !existingCustomer && !customerRegistration?.fullName;

    return { captureFullName };
  }

  public validateAndParseFullName(
    fullName: string,
    allowSingleName = false,
  ): {
    firstName: string;
    middleName: string | null;
    lastName: string | null;
  } {
    const nameParts = fullName.trim().split(/\s+/);

    if (!allowSingleName && nameParts.length < 2) {
      throw new ValidationException(false, {
        fullName: ['Full name must contain a last name'],
      });
    }

    return {
      firstName: nameParts[0],
      middleName: nameParts.length > 2 ? nameParts.slice(1, -1).join(' ') : null,
      lastName: nameParts.length > 1 ? nameParts[nameParts.length - 1] : null,
    };
  }

  public async storeMobileAndDeviceHashV2(
    payload: MobileWithHashType,
    auth: AuthContract,
    discoveryToken: string,
  ): Promise<AuthTokenResponseType & { customerType: CustomerTypeEnum }> {
    let status = RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP;

    const data = await Promise.all([
      CustomerRegistration.query()
        .where({ mobile: payload.mobile })
        .whereRaw(this.customerRegistrationValidityQuery)
        .first(),
      Customer.query()
        .whereHas('mobile', (mobileQuery) => {
          mobileQuery.where({ mobile: payload.mobile });
        })
        .preload('bureauReport')
        .first(),
    ]);

    let customerRegistration = data[0];
    const existingCustomer = data[1];
    if (existingCustomer?.status === CustomerStatusEnum.SUSPENDED) {
      throw new UnProcessableException('You are blocked. Please contact customer support');
    }

    const deeplinkTypeValue = (payload?.onboardingLenderDeeplinkAssignment ??
      payload?.deeplinkType) as OnboardingLenderDeeplinkAssignmentEnum;
    let onboardingAssignment;
    if (deeplinkTypeValue) {
      onboardingAssignment =
        (Object.values(OnboardingLenderDeeplinkAssignmentEnum).find(
          (enumValue) => enumValue.toLowerCase() === deeplinkTypeValue.toLowerCase(),
        ) as OnboardingLenderDeeplinkAssignmentEnum | undefined) ?? OnboardingLenderDeeplinkAssignmentEnum.NONE;
    }

    let isDiscoveryJourney = false;

    const discoveryJourney = await DiscoverySessionService.handleTokenBasedJourney(discoveryToken);
    if (discoveryJourney.isDiscoveryUser) {
      const discoverySession = await DiscoverySessionService.getSessionByToken(discoveryToken);
      if (discoverySession && !discoverySession.isExpired()) {
        isDiscoveryJourney = true;
      }
    }

    let meta = Object.assign(
      {},
      {
        deviceData: payload.deviceData,
        utmOrgCode: payload.utmOrgCode,
        onboardingLenderDeeplinkAssignment: onboardingAssignment,
        ...(isDiscoveryJourney && {
          journeyType: BureauJourneyTypeEnum.DISCOVERY,
          discoveryToken,
        }),
        ...(payload.referralCode && { referralCode: payload.referralCode }),
        discoveryScreenSelectedLender: payload?.discoveryScreenSelectedLender ?? null,
      },
    );

    if (customerRegistration) {
      meta = Object.assign({}, customerRegistration.meta, meta);
      customerRegistration = await CustomerRegistration.validateUpdate(customerRegistration.id, { meta, status });
    }

    if (!customerRegistration) {
      const customerExists = !!existingCustomer;
      customerRegistration = await CustomerRegistration.validateCreate({ ...payload, status, meta });

      if (customerExists) {
        const registeredCustomerRegistration = await this.handleCustomerRegistrationForRegisteredCustomer(
          customerRegistration,
          existingCustomer,
        );

        if (registeredCustomerRegistration) {
          customerRegistration = registeredCustomerRegistration;
          status = registeredCustomerRegistration.status;
        }
      }
    }

    if (!existingCustomer) {
      await CustomerTimeline.validateCreate({
        customerRegistrationId: customerRegistration.id,
        status,
      });
    }

    const authUser = await auth.use('customerRegistration').login(customerRegistration, {
      expiresIn: `${Env.get('REGISTRATION_AUTH_TOKEN_EXPIRY_DAYS')} days`,
    });

    return {
      token: authUser.token,
      type: authUser.type,
      screen: CustomerRegistrationScreenMappingsV2[status],
      customerType: existingCustomer ? CustomerTypeEnum.EXISTING : CustomerTypeEnum.NEW,
    };
  }

  public async requestOtp(
    customerInRegistration: CustomerRegistration,
  ): Promise<{ otp: number | null; customerType: CustomerTypeEnum }> {
    const { otp } = await OtpService.new({ mobile: customerInRegistration.mobile }, OtpType.REGISTRATION);

    const options = { mobile: customerInRegistration.mobile, otp };
    Event.emit('customer:registration_otp', options);

    const existingCustomer = await CustomerService.getCustomerByMobile(customerInRegistration.mobile);

    return {
      otp: Utils.canSendOtpInResponse(customerInRegistration.mobile) ? otp : null,
      customerType: existingCustomer ? CustomerTypeEnum.EXISTING : CustomerTypeEnum.NEW,
    };
  }

  private async hasStartedAnyLenderJourney(customer: Customer): Promise<boolean> {
    const result = await DcbCustomerDetail.query()
      .where(DcbCustomerDetail.columnName('customerId'), customer.id)
      .orWhereExists(SbmCustomerDetail.query().select(1).where(SbmCustomerDetail.columnName('customerId'), customer.id))
      .orWhereExists(
        YesBankCustomerDetail.query().select(1).where(YesBankCustomerDetail.columnName('customerId'), customer.id),
      )
      .select(1)
      .first();

    return !!result;
  }

  public async assignReferralCodeViaDeeplinkUpdate({
    customer,
    referralCode,
    referrerCodeType,
  }: {
    customer: Customer;
    referralCode?: string;
    referrerCodeType?: string;
  }): Promise<{
    updated: boolean;
    reason:
      | 'UPDATED'
      | 'REFERRER_ALREADY_EXIST'
      | 'JOURNEY_ALREADY_STARTED'
      | 'SELF_REFERRAL'
      | 'INVALID_REFERRAL_CODE';
  }> {
    const [hasStartedJourney, referrer, existingRegisteredReferral] = await Promise.all([
      this.hasStartedAnyLenderJourney(customer),
      Customer.findOneBy({ referralCode: referralCode }),
      ReferralHistory.query()
        .where(ReferralHistory.columnName('refereeId'), customer.id)
        .andWhere(ReferralHistory.columnName('isRegistered'), true)
        .first(),
    ]);

    if (!referrer) {
      return { updated: false, reason: 'INVALID_REFERRAL_CODE' };
    }

    const referralHistoryExist = await ReferralHistory.query()
      .where(ReferralHistory.columnName('refereeId'), customer.id)
      .orderBy(ReferralHistory.columnName('createdAt'), 'desc')
      .first();

    if (referrer?.id && referralHistoryExist && referralHistoryExist.referrerId === referrer.id) {
      return { updated: false, reason: 'REFERRER_ALREADY_EXIST' };
    }
    let meta = { referrerCodeType };
    if (referrer.id === customer.id) {
      meta = Object.assign(meta, { selfReferralAttempt: true });
    }

    const isRegistered = !existingRegisteredReferral;

    await ReferralHistory.validateCreate({
      referrerId: referrer?.id,
      refereeId: customer.id,
      isRegistered,
      referrerCode: referralCode,
      isJourneyStarted: false,
      isCardIssued: false,
      meta,
    });
    if (hasStartedJourney) {
      return { updated: false, reason: 'JOURNEY_ALREADY_STARTED' };
    }
    if (referrer.id === customer.id) {
      return { updated: false, reason: 'SELF_REFERRAL' };
    }
    if (customer.referrerCode) {
      return { updated: false, reason: 'REFERRER_ALREADY_EXIST' };
    }
    if (!customer.referrerCode) {
      await Customer.validateUpdate(customer.id, {
        referrerCode: referralCode,
      });
    }
    return { updated: true, reason: 'UPDATED' };
  }

  public async assignReferralCodeAfterOtpVerification({
    customer,
    referrerCode,
  }: {
    customer: Customer;
    referrerCode?: string;
  }): Promise<void> {
    if (!referrerCode) {
      return;
    }
    const hasStartedJourney = await this.hasStartedAnyLenderJourney(customer);
    if (hasStartedJourney) {
      return;
    }
    const referrer = await Customer.findOneBy({ referralCode: referrerCode });
    if (!referrer || referrer.id === customer.id) {
      return;
    }

    const referralHistoryExist = await ReferralHistory.query()
      .where(ReferralHistory.columnName('refereeId'), customer.id)
      .orderBy(ReferralHistory.columnName('createdAt'), 'desc')
      .first();

    if (referrer?.id && referralHistoryExist && referralHistoryExist.referrerId === referrer.id) {
      return;
    }
    await ReferralHistory.validateCreate({
      referrerId: referrer.id,
      refereeId: customer.id,
      referrerCode,
      isRegistered: true,
      isJourneyStarted: false,
      isCardIssued: false,
      meta: { referrerCodeType: 'OTP_VERIFICATION' },
    });

    if (!customer.referrerCode) {
      await Customer.validateUpdate(customer.id, {
        referrerCode: referrerCode,
      });
    }
  }

  public async verifyOtpV2({
    otp,
    customerInRegistration,
    auth,
    simBindingSignature,
    journeyType,
    appsFlyerId,
    securedCardVariation,
    appVersion,
    onboardingLenderDeeplinkAssignment,
  }: {
    otp: number;
    customerInRegistration: CustomerRegistration;
    auth: AuthContract;
    simBindingSignature: string;
    journeyType?: string;
    appsFlyerId?: string;
    securedCardVariation?: SecuredCardVariationEnum;
    appVersion?: string;
    onboardingLenderDeeplinkAssignment?: OnboardingLenderDeeplinkAssignmentEnum;
  }): Promise<RegistrationSuccessResponseType> {
    const isValidOtp = await OtpService.verify({ mobile: customerInRegistration.mobile }, otp, OtpType.REGISTRATION);
    if (!isValidOtp) {
      throw new UnProcessableException('Invalid OTP');
    }

    const meta = Object.assign({}, customerInRegistration.meta, {
      isCredilioOtpVerified: true,
    });
    // Check for visa migration flow for all existing customers
    const visaMigrationResult = await SbmVisaMigrationService.checkVisaMigrationFlow(customerInRegistration.mobile);
    const customerMobile = await Mobile.query()
      .where({ mobile: customerInRegistration.mobile })
      .preload('customer')
      .first();
    if (customerMobile?.customer) {
      if (
        !customerMobile.customer.meta?.onboardingJourneyType ||
        customerMobile.customer.meta?.onboardingJourneyType !== journeyType
      ) {
        const meta = Object.assign({}, customerMobile.customer?.meta, {
          onboardingJourneyType: journeyType,
          sourceType: CustomerLeadSourceTypeEnum.NOVIO_APP,
        });
        await Customer.validateUpdate(customerMobile?.customer?.id, {
          meta: meta,
        });
      }

      let onboardingAssignment = customerInRegistration.meta?.onboardingLenderDeeplinkAssignment;
      if (!onboardingAssignment && onboardingLenderDeeplinkAssignment) {
        onboardingAssignment =
          (Object.values(OnboardingLenderDeeplinkAssignmentEnum).find(
            (enumValue) => enumValue.toLowerCase() === onboardingLenderDeeplinkAssignment.toLowerCase(),
          ) as OnboardingLenderDeeplinkAssignmentEnum | undefined) ?? OnboardingLenderDeeplinkAssignmentEnum.NONE;
      }

      if (onboardingAssignment && onboardingAssignment !== OnboardingLenderDeeplinkAssignmentEnum.NONE) {
        const updatedCustomer = await Customer.find(customerMobile.customer.id);
        if (!updatedCustomer) {
          throw new UnProcessableException('User not found');
        }

        await this.assignLenderFromDeeplinkType(updatedCustomer, onboardingAssignment);
      }

      const bureauReport = await BureauReportService.getBureauReportDuringInterval(customerMobile?.customerId);
      if (bureauReport?.report && !Utils.isEmptyObject(bureauReport?.report)) {
        await this.expireOldSessions(customerMobile.id);
        const loginToken = await auth.use('api').login(customerMobile, {
          expiresIn: `${Env.get('AUTH_TOKEN_EXPIRY_DAYS')} days`,
        });

        await this.assignReferralCodeAfterOtpVerification({
          customer: customerMobile.customer,
          referrerCode: customerInRegistration?.meta?.referralCode,
        });

        await CustomerTimeline.validateCreate({
          customerRegistrationId: customerInRegistration.id,
          status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
          customerId: customerMobile.customer.id,
        });

        const deviceData = {
          ...customerInRegistration?.meta?.deviceData,
          appsFlyerId,
        };

        if (deviceData && deviceData.deviceId) {
          await CustomerDeviceService.setDeviceForCustomer(customerMobile?.customer, customerMobile.mobile, deviceData);
          await DcbCustomerDetail.updateOneBy(
            { customerId: customerMobile.customerId },
            { dcbSpenseDeviceBindingStatus: false },
          );
        }
        const simBindingRequired = await this.isSimBindingRequired(customerMobile.customer, simBindingSignature);
        Event.emit('clevertap:onboarding_otp_submit', {
          customerId: customerMobile.customer.id,
          screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
          onboardingJourneyType: journeyType,
        });

        Event.emit('mixpanel:onboarding_otp_submit', {
          customerId: customerMobile.customer.id,
          screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
          onboardingJourneyType: journeyType,
        });

        Event.emit('singular:onboarding_otp_submit', {
          customerId: customerMobile.customer.id,
          screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
          onboardingJourneyType: journeyType,
        });

        Event.emit('apps_flyer:onboarding_otp_submit', {
          customerId: customerMobile.customer.id,
          screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
          onboardingJourneyType: journeyType,
        });
        Event.emit('firebase:onboarding_otp_submit', {
          customerId: customerMobile.customer.id,
          screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
          onboardingJourneyType: journeyType,
        });

        await customerMobile.customer.load('customerSbmLeadDetails');
        await customerMobile.customer.load('customerYesBankLeadDetails');
        await customerMobile.customer.load('customerDcbLeadDetails');
        const iobCustomerDetail = await IobCustomerDetail.findBy('customerId', customerMobile.customer.id);

        let showLoadingScreen = false;
        const isBureauFetchWaitingPeriodCompleted = await CustomerService.doesBureauFetchWaitingPeriodCompleted(
          customerMobile.customer as Customer,
        );
        if (
          !customerMobile.customer?.customerSbmLeadDetails &&
          !customerMobile.customer?.customerYesBankLeadDetails &&
          !customerMobile.customer?.customerDcbLeadDetails &&
          !iobCustomerDetail &&
          customerMobile.customer?.fullName &&
          !isBureauFetchWaitingPeriodCompleted
        ) {
          showLoadingScreen = true;
          Event.emit('customer:yes_eligibility_check', {
            customerId: customerMobile.customer.id,
          });
        }

        const action = visaMigrationResult.requiresMigration
          ? { screen: visaMigrationResult.screen as RegistrationScreenEnum }
          : showLoadingScreen
          ? this.returnActionWithScreen(RegistrationStatusEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER, true).action
          : customerMobile.customer?.fullName
          ? simBindingRequired.status
            ? { screen: simBindingRequired.screen || CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN }
            : this.returnActionWithScreen(RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD, true).action
          : this.returnActionWithScreen(RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME, true).action;

        const customerDetailsCaptureType = customerMobile.customer?.meta?.customerDetailsCaptureType;

        return {
          id: customerInRegistration.id,
          customerId: customerMobile.id,
          action: {
            ...action,
            customerDetailsCaptureType,
          },
          token: loginToken.token,
          type: loginToken.type,
          customerType: CustomerTypeEnum.EXISTING,
          novioCode: customerMobile.customer?.code,
        };
      }
    }

    const {
      mobile: registeredMobile,
      isNewRegistration,
      customer,
    } = await this.createCustomerFromRegistration({
      customerRegistration: customerInRegistration,
      journeyType,
      securedCardVariation,
      appVersion,
    });

    const updateData = {
      customerRegistration: customerInRegistration,
      meta,
      statusToBeSet: customer?.fullName
        ? RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD
        : RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME,
      customerId: customer.id,
    };

    const updatedCustomerRegistration: (CustomerRegistration & Partial<{ type: string; token: string }>) | null =
      await this.updateCustomerRegistration(updateData);

    if (updatedCustomerRegistration) {
      await customer.load('customerSbmLeadDetails');
      await customer.load('customerYesBankLeadDetails');

      let status = customer?.fullName
        ? isNewRegistration
          ? RegistrationStatusEnum.CUSTOMER_REGISTERED
          : RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD
        : RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME;

      updatedCustomerRegistration.action.screen = this.returnActionWithScreen(status, true).action.screen;

      if (
        !isNewRegistration &&
        !customer.customerSbmLeadDetails &&
        !customer.customerYesBankLeadDetails &&
        customer.fullName
      ) {
        status = RegistrationStatusEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER;
      }

      const response: {
        id: number;
        customerId?: number;
        action: StatusSubStatusNextActionReturnType & {
          screen: RegistrationScreenEnum | CustomerScreenEnum;
          customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
        };
        token?: string;
        type?: string;
        customerType?: CustomerTypeEnum;
        novioCode?: string;
      } = {
        id: updatedCustomerRegistration.id,
        action: {
          ...this.returnActionWithScreen(status, true).action,
          customerDetailsCaptureType: customer?.meta?.customerDetailsCaptureType,
        },
        novioCode: customer.code,
      };

      const loginToken = await auth.use('api').login(registeredMobile, {
        expiresIn: `${Env.get('AUTH_TOKEN_EXPIRY_DAYS')} days`,
      });

      await this.assignReferralCodeAfterOtpVerification({
        customer,
        referrerCode: customerInRegistration?.meta?.referralCode,
      });

      await CustomerTimeline.validateCreate({
        customerRegistrationId: customerInRegistration.id,
        status,
        customerId: customer.id,
      });

      response.token = loginToken.token;
      response.type = loginToken.type;
      response.customerId = updatedCustomerRegistration.customerId;

      const deviceData = {
        ...updatedCustomerRegistration?.meta?.deviceData,
        appsFlyerId,
      };

      if (deviceData && deviceData.deviceId) {
        await CustomerDeviceService.setDeviceForCustomer(customer, registeredMobile.mobile, deviceData);
        await DcbCustomerDetail.updateOneBy({ customerId: customer.id }, { dcbSpenseDeviceBindingStatus: false });
      }

      await CustomerRegistration.validateUpdate(updatedCustomerRegistration.id, {
        ...updatedCustomerRegistration.toObject(),
        customerId: customer.id,
        status,
      });

      await customer.refresh();
      const meta = Object.assign({}, customer.meta, customerInRegistration.meta);

      await Customer.updateOneBy(
        { id: updatedCustomerRegistration.customerId },
        { status: CustomerStatusEnum.APPROVED, meta },
      );

      Event.emit('clevertap:onboarding_otp_submit', {
        customerId: customer.id,
        screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
        onboardingJourneyType: journeyType,
      });

      Event.emit('mixpanel:onboarding_otp_submit', {
        customerId: customer.id,
        screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
        onboardingJourneyType: journeyType,
      });

      Event.emit('singular:onboarding_otp_submit', {
        customerId: customer.id,
        screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
        onboardingJourneyType: journeyType,
      });

      Event.emit('apps_flyer:onboarding_otp_submit', {
        customerId: customer.id,
        screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
        onboardingJourneyType: journeyType,
      });
      Event.emit('firebase:onboarding_otp_submit', {
        customerId: customer.id,
        screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
        onboardingJourneyType: journeyType,
      });

      if (isNewRegistration) {
        response.customerType = CustomerTypeEnum.NEW;
      } else {
        response.customerType = CustomerTypeEnum.EXISTING;
      }

      if (customer.fullName) {
        const shouldRefreshBureauReport = await BureauReportService.shouldRefreshBureauReport(customer.id);
        if (shouldRefreshBureauReport) {
          Event.emit('customer:fetch_bureau_report', {
            customerId: customer.id,
            isRefresh: true,
          });
        }

        if (isNewRegistration) {
          response.customerType = CustomerTypeEnum.NEW;
          Event.emit('clevertap:registration_completed', {
            customerId: customer.id,
          });

          Event.emit('singular:registration_completed', {
            customerId: customer.id,
          });

          Event.emit('apps_flyer:registration_completed', {
            customerId: customer.id,
          });
          Event.emit('firebase:registration_completed', {
            customerId: customer.id,
          });

          Event.emit('mixpanel:registration_completed', {
            customerId: customer.id,
          });
        } else {
          response.customerType = CustomerTypeEnum.EXISTING;
          Event.emit('clevertap:app_login', {
            customerId: customer.id,
          });
        }
      }
      const simBindingRequired = await this.isSimBindingRequired(customer, simBindingSignature);
      if (simBindingRequired.status && customer?.fullName) {
        response.action.screen = simBindingRequired.screen || CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN;
      }

      // For discovery journey users, redirect to SBM email screen to start card application
      if (
        isNewRegistration &&
        customer?.fullName &&
        customerInRegistration.meta?.journeyType === BureauJourneyTypeEnum.DISCOVERY
      ) {
        response.action.screen = CustomerScreenEnum.CC_SBM_EMAIL_INPUT_SCREEN;
      }

      if (visaMigrationResult.requiresMigration && response.customerType === CustomerTypeEnum.EXISTING) {
        response.action.screen = visaMigrationResult.screen as RegistrationScreenEnum;
      }
      return response;
    }

    Event.emit('clevertap:onboarding_otp_submit', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
      onboardingJourneyType: journeyType,
    });

    Event.emit('mixpanel:onboarding_otp_submit', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
      onboardingJourneyType: journeyType,
    });

    Event.emit('singular:onboarding_otp_submit', {
      customerId: customer?.id,
      screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
      onboardingJourneyType: journeyType,
    });

    Event.emit('apps_flyer:onboarding_otp_submit', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
      onboardingJourneyType: journeyType,
    });

    Event.emit('firebase:onboarding_otp_submit', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
      onboardingJourneyType: journeyType,
    });

    const customerDetailsCaptureType = customer.meta?.customerDetailsCaptureType;

    return {
      id: customerInRegistration.id,
      customerId: customer.id,
      novioCode: customer.code,
      action: {
        screen: visaMigrationResult.requiresMigration
          ? (visaMigrationResult.screen as RegistrationScreenEnum)
          : CustomerRegistrationScreenMappingsV2[
              customer?.fullName
                ? RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD
                : RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME
            ],
        customerDetailsCaptureType,
      },
      customerType: CustomerTypeEnum.EXISTING,
    };
  }

  public async fetchCredilioCustomerProfile(
    customerRegistrationId: number,
    { pan }: { pan: string },
  ): Promise<Partial<CredilioCustomerProfileType> | null> {
    const credilioApiResponse = await CredilioApiService.fetchCredilioCustomerProfile(customerRegistrationId, { pan });

    if (credilioApiResponse.success) {
      return credilioApiResponse.data as CredilioCustomerProfileType;
    }

    return null;
  }

  private async updateCustomerRegistration({
    customerRegistration,
    customerId,
    statusToBeSet,
    meta,
    otherData,
  }: {
    customerRegistration: CustomerRegistration;
    customerId?: number;
    statusToBeSet?: RegistrationStatusEnum;
    meta?: Record<string, unknown>;
    otherData?: Record<string, unknown>;
  }): Promise<CustomerRegistration | null> {
    if (statusToBeSet && !Object.values(RegistrationStatusEnum).includes(statusToBeSet)) {
      throw new UnProcessableException('Could not update customer status please try again');
    }

    const updatedMeta = Object.assign({}, customerRegistration.meta, meta);

    if (statusToBeSet) {
      await CustomerTimeline.validateCreate({
        customerRegistrationId: customerRegistration.id,
        status: statusToBeSet,
        customerId,
      });
    }

    await CustomerRegistration.validateUpdate(customerRegistration.id, {
      meta: updatedMeta,
      status: statusToBeSet,
      customerId: customerId ?? undefined,
      ...otherData,
    });

    return CustomerRegistration.find(customerRegistration.id);
  }

  private async createCustomerFromRegistration(data: {
    customerRegistration: CustomerRegistration;
    journeyType?: string;
    securedCardVariation?: SecuredCardVariationEnum;
    appVersion?: string;
  }): Promise<{ customer: Customer; mobile: Mobile; isNewRegistration: boolean }> {
    const { customerRegistration, journeyType, securedCardVariation, appVersion } = data;
    await customerRegistration.refresh();

    if (
      ![
        RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
        RegistrationStatusEnum.BUREAU_EXIST_VERIFY_OTP,
        RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU,
        RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
        RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN,
        RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP,
        RegistrationStatusEnum.CUSTOMER_REGISTERED,
      ].includes(customerRegistration.status)
    ) {
      throw new UnProcessableException('Cannot continue with customer confirmation, please check the status.');
    }

    let existingCustomer;
    const existingMobile = await Mobile.query()
      .where({ mobile: customerRegistration.mobile })
      .preload('customer')
      .first();
    if (existingMobile) {
      existingCustomer = await Customer.query()
        .where(Customer.queryColumn('id'), existingMobile.customerId)
        .preload('mobile')
        .first();
    }

    if (existingCustomer) {
      await this.expireOldSessions(existingCustomer.mobile?.id);

      return {
        customer: existingCustomer,
        mobile: existingCustomer.mobile,
        isNewRegistration: false,
      };
    }

    if (existingMobile) {
      const onboardingJourneyType = journeyType ? { onboardingJourneyType: journeyType } : {};
      const securedCardVariationObject = {};
      let showDcbCard = false;
      let showIobCard = false;
      let showSbmCard = true;
      let creditCardJourneyType: CreditCardJourneyTypeEnum;
      let securedCardRemark: string;

      const onboardingAssignment = customerRegistration.meta
        ?.onboardingLenderDeeplinkAssignment as OnboardingLenderDeeplinkAssignmentEnum;
      const deeplinkLenderSettings = this.getLenderSettingsFromDeeplinkType(onboardingAssignment);

      let lenderDeeplink = Object.assign(
        {},
        { onboardingAssignment: customerRegistration.meta?.onboardingLenderDeeplinkAssignment },
      );
      if (deeplinkLenderSettings) {
        creditCardJourneyType = deeplinkLenderSettings.creditCardJourneyType;
        showSbmCard = deeplinkLenderSettings.showSbm;
        showDcbCard = deeplinkLenderSettings.showDcb;
        showIobCard = deeplinkLenderSettings.showIob;
        securedCardRemark = `New App - Deeplink ${onboardingAssignment} - ${creditCardJourneyType} Redirection - Display ${creditCardJourneyType}`;

        if (deeplinkLenderSettings.securedCardVariation) {
          Object.assign(securedCardVariationObject, {
            securedCardVariation: deeplinkLenderSettings.securedCardVariation,
            showDcb: true,
          });
          securedCardRemark = `New App - Deeplink ${onboardingAssignment} - Secured Redirection - Variation ${deeplinkLenderSettings.securedCardVariation} - Display Secured Card`;
        }
        lenderDeeplink = Object.assign(lenderDeeplink, {
          isReceivedForAssignment: true,
          isReAssignedFromDeepLink: true,
          remark: `Assigned Lender via Deeplink on register`,
        });
      } else {
        // Check if this is a discovery journey - auto-assign SBM and set journey type
        const isDiscoveryJourney = customerRegistration.meta?.journeyType === BureauJourneyTypeEnum.DISCOVERY;
        if (isDiscoveryJourney) {
          Object.assign(onboardingJourneyType, { onboardingJourneyType: BureauJourneyTypeEnum.DISCOVERY });
        }
        creditCardJourneyType = await CustomerService.getSecuredCardRedirectionRatio();
        securedCardRemark = `New App - ${creditCardJourneyType} Redirection Selected ${creditCardJourneyType} - Display ${creditCardJourneyType}`;
        if (creditCardJourneyType === CreditCardJourneyTypeEnum.UNIFICATION) {
          const variation = await CustomerService.getSecuredCardJourneyVariation(securedCardVariation);
          Object.assign(securedCardVariationObject, { securedCardVariation: variation, showDcb: true });
          securedCardRemark = `New App - Secured Redirection Selected ${creditCardJourneyType} - Variation ${variation} - Display Secured Card`;
        } else {
          showDcbCard = creditCardJourneyType === CreditCardJourneyTypeEnum.DCB;
          showIobCard = creditCardJourneyType === CreditCardJourneyTypeEnum.IOB;
        }
      }

      const customerDetailsCaptureType = await CustomerService.getCustomerDetailsCaptureType(appVersion);
      const isEligibleForNovioCardsSection = await CustomerService.checkNovioCardSectionEligibility(appVersion);
      const sbmVersion =
        creditCardJourneyType === CreditCardJourneyTypeEnum.SBM ? SbmVersion.getSbmVersionRatio(appVersion) : null;

      const verifiedCustomer = await Customer.validateCreate({
        status: CustomerStatusEnum.IN_PROGRESS,
        fullName: customerRegistration.fullName,
        lastName: customerRegistration.lastName,
        registrationStartDate: customerRegistration.createdAt,
        showSbm: showSbmCard,
        showDcb: showDcbCard,
        showIob: showIobCard,
        creditCardJourneyType,
        sbmVersion,
        meta: {
          customerType: CustomerType.M2P1,
          sourceType: CustomerLeadSourceTypeEnum.NOVIO_APP,
          fetchBureauFromCredilio: customerRegistration.meta?.fetchBureauFromCredilio,
          isBureauMaskedMobile: customerRegistration.meta?.isBureauMaskedMobile,
          ...onboardingJourneyType,
          lenderDeeplink,
          securedCardRemark,
          customerDetailsCaptureType,
          isDiscoveryJourney: customerRegistration.meta?.journeyType === BureauJourneyTypeEnum.DISCOVERY,
          isEligibleForNovioCardsSection,
        },
        ...securedCardVariationObject,
      });

      const suspendedCustomer = await Customer.validateUpdate(existingMobile.customerId, {
        status: CustomerStatusEnum.SUSPENDED,
        suspendedDate: DateTime.now().toUTC(),
      });

      await Mobile.validateUpdate(existingMobile.id, {
        customerId: verifiedCustomer.id,
      });

      if (suspendedCustomer) {
        await this.expireOldSessions(existingMobile.id);
      }

      // Mark discovery session as registered if this was a discovery journey
      if (customerRegistration.meta?.discoveryToken) {
        await DiscoverySessionService.markSessionAsRegistered(
          customerRegistration.meta.discoveryToken,
          verifiedCustomer.id,
        );
      }

      return {
        customer: verifiedCustomer,
        mobile: existingMobile,
        isNewRegistration: true,
      };
    }

    const credilioCustomerProfile =
      customerRegistration.meta?.credilioCustomerProfile &&
      !Utils.isEmptyObject(customerRegistration.meta.credilioCustomerProfile)
        ? customerRegistration.meta.credilioCustomerProfile
        : null;
    let email;
    let officeEmail;
    if (credilioCustomerProfile?.email) {
      const existingEmailProfile = await Customer.findOneBy({ email: credilioCustomerProfile.email });
      email = !existingEmailProfile ? credilioCustomerProfile.email : null;
    }

    if (credilioCustomerProfile?.officeEmail) {
      const existingOfficeEmailProfile = await Customer.findOneBy({ officeEmail: credilioCustomerProfile.officeEmail });
      officeEmail = !existingOfficeEmailProfile ? credilioCustomerProfile.officeEmail : null;
    }

    const profileData = {
      ...(credilioCustomerProfile?.fatherName ? { fatherName: credilioCustomerProfile.fatherName } : {}),
      ...(credilioCustomerProfile?.gender ? { gender: credilioCustomerProfile.gender } : {}),
      ...(email ? { email } : {}),
      ...(credilioCustomerProfile?.salutation ? { salutation: credilioCustomerProfile.salutation } : {}),
      ...(credilioCustomerProfile?.pincode ? { pinocde: credilioCustomerProfile.pincode } : {}),
      ...(credilioCustomerProfile?.employmentType ? { employmentType: credilioCustomerProfile.employmentType } : {}),
      ...(credilioCustomerProfile?.birthDate ? { birthDate: credilioCustomerProfile.birthDate } : {}),
      ...(credilioCustomerProfile?.companyName ? { companyName: credilioCustomerProfile.companyName } : {}),
      ...(credilioCustomerProfile?.primaryBankId ? { primaryBankId: credilioCustomerProfile.primaryBankId } : {}),
      ...(credilioCustomerProfile?.secondaryBankId ? { secondaryBankId: credilioCustomerProfile.secondaryBankId } : {}),
      ...(credilioCustomerProfile?.annualIncome ? { annualIncome: credilioCustomerProfile.annualIncome } : {}),
      ...(credilioCustomerProfile?.netMonthlySalary
        ? { netMonthlySalary: credilioCustomerProfile.netMonthlySalary }
        : {}),
      ...(officeEmail ? { officeEmail } : {}),
      ...(credilioCustomerProfile?.highestEducation
        ? { highestEducation: credilioCustomerProfile.highestEducation }
        : {}),
      ...(credilioCustomerProfile?.indianNationality
        ? { indianNationality: credilioCustomerProfile.indianNationality }
        : {}),
      ...(credilioCustomerProfile?.typeOfIndustry ? { typeOfIndustry: credilioCustomerProfile.typeOfIndustry } : {}),
    } as unknown as Customer;

    const unregisteredCustomer = await UnregisteredCustomer.findOneBy({ mobile: customerRegistration.mobile });
    const customerCode = unregisteredCustomer?.code ? { code: unregisteredCustomer.code } : {};
    const canShowUpi = unregisteredCustomer?.meta?.showUpi ? { showUpi: unregisteredCustomer?.meta?.showUpi } : {};
    const canShowOnArrival = unregisteredCustomer?.meta?.showOnArrival
      ? { showOnArrival: unregisteredCustomer?.meta?.showOnArrival }
      : {};

    const onboardingJourneyType = journeyType ? { onboardingJourneyType: journeyType } : {};
    const securedCardVariationObject = {};
    let showDcbCard = false;
    let showIobCard = false;
    let showSbmCard = true;
    let creditCardJourneyType: CreditCardJourneyTypeEnum;
    let securedCardRemark: string;

    const onboardingAssignment = customerRegistration.meta
      ?.onboardingLenderDeeplinkAssignment as OnboardingLenderDeeplinkAssignmentEnum;
    const deeplinkLenderSettings = this.getLenderSettingsFromDeeplinkType(onboardingAssignment);

    let lenderDeeplink = Object.assign(
      {},
      {
        onboardingAssignment: customerRegistration.meta?.onboardingLenderDeeplinkAssignment,
        isReceivedForAssignment: false,
        isReAssignedFromDeepLink: false,
      },
    );
    if (deeplinkLenderSettings) {
      creditCardJourneyType = deeplinkLenderSettings.creditCardJourneyType;
      showSbmCard = deeplinkLenderSettings.showSbm;
      showDcbCard = deeplinkLenderSettings.showDcb;
      showIobCard = deeplinkLenderSettings.showIob;
      securedCardRemark = `New App - Deeplink ${onboardingAssignment} - ${creditCardJourneyType} Redirection - Display ${creditCardJourneyType}`;

      if (deeplinkLenderSettings.securedCardVariation) {
        Object.assign(securedCardVariationObject, {
          securedCardVariation: deeplinkLenderSettings.securedCardVariation,
          showDcb: true,
        });
        securedCardRemark = `New App - Deeplink ${onboardingAssignment} - Secured Redirection - Variation ${deeplinkLenderSettings.securedCardVariation} - Display Secured Card`;
      }
      lenderDeeplink = Object.assign(lenderDeeplink, {
        isReceivedForAssignment: true,
        isReAssignedFromDeepLink: true,
        remark: `Assigned Lender via Deeplink on register`,
      });
    } else {
      // Check if this is a discovery journey - auto-assign SBM and set journey type
      const isDiscoveryJourney = customerRegistration.meta?.journeyType === BureauJourneyTypeEnum.DISCOVERY;
      if (isDiscoveryJourney) {
        Object.assign(onboardingJourneyType, { onboardingJourneyType: BureauJourneyTypeEnum.DISCOVERY });
      }
      creditCardJourneyType = await CustomerService.getSecuredCardRedirectionRatio();
      securedCardRemark = `New App - ${creditCardJourneyType} Redirection Selected ${creditCardJourneyType} - Display ${creditCardJourneyType}`;
      if (creditCardJourneyType === CreditCardJourneyTypeEnum.UNIFICATION) {
        const variation = await CustomerService.getSecuredCardJourneyVariation(securedCardVariation);
        Object.assign(securedCardVariationObject, { securedCardVariation: variation, showDcb: true });
        securedCardRemark = `New App - Secured Redirection Selected ${creditCardJourneyType} - Variation ${variation} - Display Secured Card`;
      } else {
        showDcbCard = creditCardJourneyType === CreditCardJourneyTypeEnum.DCB;
        showIobCard = creditCardJourneyType === CreditCardJourneyTypeEnum.IOB;
      }
    }

    const customerDetailsCaptureType = await CustomerService.getCustomerDetailsCaptureType(appVersion);
    const isEligibleForNovioCardsSection = await CustomerService.checkNovioCardSectionEligibility(appVersion);
    const sbmVersion =
      creditCardJourneyType === CreditCardJourneyTypeEnum.SBM ? SbmVersion.getSbmVersionRatio(appVersion) : null;

    const verifiedCustomer = await Customer.validateCreate({
      ...profileData,
      status: CustomerStatusEnum.IN_PROGRESS,
      fullName: customerRegistration.fullName,
      lastName: customerRegistration.lastName,
      registrationStartDate: customerRegistration.createdAt,
      utmOrgCode: customerRegistration.meta.utmOrgCode,
      ...customerCode,
      showSbm: showSbmCard,
      showDcb: showDcbCard,
      showIob: showIobCard,
      creditCardJourneyType,
      sbmVersion,
      meta: {
        customerType: CustomerType.M1P1,
        sourceType: CustomerLeadSourceTypeEnum.NOVIO_APP,
        fetchBureauFromCredilio: customerRegistration.meta?.fetchBureauFromCredilio,
        isBureauMaskedMobile: customerRegistration.meta?.isBureauMaskedMobile,
        lenderDeeplink,
        ...onboardingJourneyType,
        ...canShowUpi,
        ...canShowOnArrival,
        securedCardRemark,
        customerDetailsCaptureType,
        isDiscoveryJourney: customerRegistration.meta?.journeyType === BureauJourneyTypeEnum.DISCOVERY,
        isEligibleForNovioCardsSection,
      },
      rblNovioLeadStatus: unregisteredCustomer?.rblNovioLeadStatus,
      ...securedCardVariationObject,
    });

    await UnregisteredCustomer.deleteBy({ mobile: customerRegistration.mobile });

    const verifiedCustomerMobile = await Mobile.validateCreate({
      mobile: customerRegistration.mobile,
      customerId: verifiedCustomer.id,
    });

    await CustomerTimeline.query().where('customerRegistrationId', '=', customerRegistration.id).update({
      customerId: verifiedCustomer.id,
    });

    const customerEligibleOffers = await CustomerEligibleOffer.query()
      .where(CustomerEligibleOffer.queryColumn('customerId'), verifiedCustomer.id)
      .andWhere(CustomerEligibleOffer.queryColumn('offerStatus'), RegistrationStatusEnum.CUSTOMER_REGISTERED);

    if (!customerEligibleOffers.length) {
      const today = DateTime.local().toString();

      const specialOffers = await SpecialOffer.query()
        .where(SpecialOffer.queryColumn('isActive'), true)
        .andWhere(SpecialOffer.queryColumn('isCompleted'), false)
        .andWhere(SpecialOffer.queryColumn('offerStatus'), RegistrationStatusEnum.CUSTOMER_REGISTERED)
        .andWhere(SpecialOffer.queryColumn('startDate'), '<=', today)
        .andWhere(SpecialOffer.queryColumn('endDate'), '>=', today);

      for (const specialOffer of specialOffers) {
        const customerEligible = await SpecialOfferMobileMapping.findOneBy({
          mobile: verifiedCustomerMobile.mobile,
          specialOfferId: specialOffer.id,
        });
        if (
          specialOffer.type === SpecialOfferTypeEnum.VALUE_PACK &&
          specialOffer?.offerData?.valuePacks?.length &&
          customerEligible
        ) {
          await CustomerEligibleOffer.validateCreate({
            customerId: verifiedCustomer.id,
            specialOfferId: specialOffer.id,
            isAvailed: false,
            offerStatus: specialOffer.offerStatus,
          });

          const banners = await OfferBanner.query().whereRaw(`meta->>'specialOfferId' = '${specialOffer.id}'`);
          if (banners.length > 0) {
            const dynamicBannersData = banners.map((banner) => ({
              customerId: verifiedCustomer.id,
              image: banner.image,
              type: banner.type,
              screen: banner.screen,
              target: banner.target,
              targetUrl: banner.targetUrl,
              isActive: true,
              meta: banner.meta,
              order: banner.order,
              startDate: banner.startDate,
              endDate: banner.endDate,
              clearCache: false,
            }));

            await DynamicBanner.createMany(dynamicBannersData);
          }

          if (specialOffer.limit) {
            const count = specialOffer.count + 1;
            Object.assign(specialOffer, {
              count,
              isCompleted: specialOffer.limit === count,
            });

            await SpecialOffer.validateUpdate(specialOffer.id, specialOffer);
          }
        }
      }
    }

    // Mark discovery session as registered if this was a discovery journey
    if (customerRegistration.meta?.discoveryToken) {
      await DiscoverySessionService.markSessionAsRegistered(
        customerRegistration.meta.discoveryToken,
        verifiedCustomer.id,
      );
    }

    return {
      customer: verifiedCustomer,
      mobile: verifiedCustomerMobile,
      isNewRegistration: true,
    };
  }

  public async getMismatchedMobile(customerInRegistration: CustomerRegistration): Promise<{ mobile: string | null }> {
    const customer = await Customer.query()
      .where({ pan: customerInRegistration.pan })
      .preload('mobile', (preloadQuery) => {
        preloadQuery.whereNot({ mobile: customerInRegistration.mobile });
      })
      .first();

    if (customer?.mobile?.mobile) {
      return { mobile: String(customer.mobile.mobile).substring(6, 10) };
    }

    return { mobile: null };
  }

  public async confirmMismatchedMobile(
    auth: AuthContract,
    { confirmedMismatchedMobile }: { confirmedMismatchedMobile: number },
    simBindingSignature: string,
  ): Promise<RegistrationSuccessResponseType | CustomerDefaultResponseType | null> {
    const customerInRegistration = auth.user as CustomerRegistration;
    const customer = await Customer.query()
      .where({ pan: customerInRegistration.pan })
      .preload('mobile', (preloadQuery) => {
        preloadQuery.whereNot({ mobile: customerInRegistration.mobile });
      })
      .first();

    if (!customer) {
      throw new UnProcessableException('Something went wrong, Please try again.');
    }

    let status =
      customer?.mobile?.mobile === confirmedMismatchedMobile
        ? RegistrationStatusEnum.CUSTOMER_REGISTERED
        : customerInRegistration.status;

    const meta = Object.assign({}, customerInRegistration.meta, {
      confirmedMismatchedMobile,
      mismatchedMobileVerifyCount: (customerInRegistration.meta?.mismatchedMobileVerifyCount || 0) + 1,
    });

    if (meta.mismatchedMobileVerifyCount > 3) {
      status = RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED;
    }

    const customerRegistration = await this.updateCustomerRegistration({
      customerRegistration: customerInRegistration,
      meta,
      statusToBeSet: status,
    });

    if (!customerRegistration) {
      return null;
    }

    if (
      customer?.mobile?.mobile !== confirmedMismatchedMobile &&
      customerRegistration.meta?.mismatchedMobileVerifyCount &&
      customerRegistration.meta?.mismatchedMobileVerifyCount <= 3
    ) {
      throw new ValidationException(false, { mobile: [`Mobile doesn't match. Check and retry.`] });
    }

    const [existingMobile, existingCustomer] = await Promise.all([
      Mobile.query().where({ mobile: customerInRegistration.mobile }).preload('customer').first(),
      Customer.query().where({ pan: customerInRegistration.pan }).preload('mobile').first(),
    ]);

    if (existingMobile && existingCustomer && confirmedMismatchedMobile) {
      if (existingMobile.customerId === existingCustomer.id) {
        throw new InternalException('Cannot continue, PAN is mapped to another Mobile');
      }

      const suspendedCustomer = await Customer.validateUpdate(existingMobile.customerId, {
        status: CustomerStatusEnum.SUSPENDED,
        suspendedDate: DateTime.now().toUTC(),
        meta: Object.assign({}, existingMobile.customer?.meta, {
          customerType: CustomerType.M2P1,
        }),
      });

      await Customer.validateUpdate(existingCustomer.id, {
        status: CustomerStatusEnum.APPROVED,
        meta: Object.assign({}, existingCustomer.meta, {
          customerType: CustomerType.M2P2,
        }),
      });

      await Mobile.deleteBy({ id: existingCustomer.mobile.id });

      await Mobile.validateUpdate(existingMobile.id, {
        customerId: existingCustomer.id,
      });

      if (suspendedCustomer) {
        await this.expireOldSessions(existingMobile.id);
      }
    } else {
      if (!existingCustomer) {
        throw new InternalException('Customer does not exist');
      }

      if (existingCustomer.mobile.mobile !== confirmedMismatchedMobile) {
        throw new InternalException('Mobile is mapped to another Customer');
      }

      const newMobile = await Mobile.validateUpdate(existingCustomer.mobile.id, {
        mobile: customerInRegistration.mobile,
      });

      await Customer.validateUpdate(existingCustomer.id, {
        status: CustomerStatusEnum.APPROVED,
        meta: Object.assign({}, existingCustomer.meta, {
          customerType: CustomerType.M2P1,
        }),
      });

      if (newMobile) {
        await this.expireOldSessions(newMobile.id);
      }
    }

    const finalCustomer = await Customer.query().where({ pan: customerInRegistration.pan }).preload('mobile').first();

    if (!finalCustomer || !finalCustomer.mobile) {
      throw new InternalException('Customer mobile details not found after update');
    }

    const loginToken = await auth.use('api').login(finalCustomer.mobile, {
      expiresIn: `${Env.get('AUTH_TOKEN_EXPIRY_DAYS')} days`,
    });

    await CustomerTimeline.validateCreate({
      customerRegistrationId: customerRegistration.id,
      status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
      customerId: customer.id,
    });

    const simBindingRequired = await this.isSimBindingRequired(customer, simBindingSignature);

    return {
      id: customerInRegistration.id,
      customerId: customer.id,
      action: simBindingRequired.status
        ? { screen: simBindingRequired.screen || CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN }
        : this.returnActionWithScreen(status).action,
      token: loginToken.token,
      type: loginToken.type,
    };
  }

  public async customerRegistrationList(
    payload: CustomerRegistrationListRequestType,
  ): Promise<SimplePaginatorContract<CustomerRegistrationListResponseType>> {
    return CustomerRegistration.query()
      .pojo<CustomerRegistrationListResponseType>()
      .select({
        id: 'id',
        createdAt: 'created_at',
        fullName: 'full_name',
        status: 'status',
      })
      .if(payload.status, (ifQuery) => {
        ifQuery.whereIn('status', payload.status as RegistrationStatusEnum[]);
      })
      .if(payload.mobile, (ifQuery) => {
        ifQuery.andWhere('mobile', payload.mobile as number);
      })
      .if(payload.from && payload.to, (ifQuery) => {
        const fromDate = DateTime.fromISO(payload.from as string)
          .startOf('day')
          .toFormat('yyyy-MM-dd HH:mm:ss');
        const toDate = DateTime.fromISO(payload.to as string)
          .endOf('day')
          .toFormat('yyyy-MM-dd HH:mm:ss');
        ifQuery.andWhereBetween('createdAt', [fromDate, toDate]);
      })
      .orderBy('updatedAt', 'desc')
      .paginate(payload.page || 1, payload.limit || 20);
  }

  public get customerRegistrationValidityQuery(): string {
    return `${CustomerRegistration.columnName('updatedAt')} BETWEEN NOW() - INTERVAL '24 HOURS' AND NOW()`;
  }

  private async expireOldSessions(registeredCustomerMobileId: number): Promise<void> {
    await CustomerApiToken.query().where('mobileId', '=', registeredCustomerMobileId).delete();
  }

  private async handleCustomerRegistrationForRegisteredCustomer(
    customerInRegistration: CustomerRegistration,
    existingCustomer: Customer,
  ): Promise<CustomerRegistration | null> {
    if (!existingCustomer.bureauReport) {
      await existingCustomer.load('bureauReport');
    }

    const bureauReportDuration = Math.floor(
      Math.abs(
        existingCustomer.bureauReport?.refreshDate
          ? (existingCustomer.bureauReport.refreshDate.diffNow(getBureauReportIntervalConditions().duration).toObject()[
              getBureauReportIntervalConditions().duration
            ] as number)
          : Infinity,
      ),
    );

    const customerId = existingCustomer.id;
    const otherData = {
      fullName: existingCustomer.fullName,
      lastName: existingCustomer?.lastName,
    };

    const skipBureauFlow =
      bureauReportDuration < getBureauReportIntervalConditions().unit &&
      existingCustomer.bureauReport?.report &&
      existingCustomer.bureauReport?.type !== BureauReportTypeEnum.NTC &&
      !Utils.isEmptyObject(existingCustomer.bureauReport?.report);

    if (skipBureauFlow) {
      const customerRegistration = await this.updateCustomerRegistration({
        customerRegistration: customerInRegistration,
        customerId,
        meta: {
          bureauJourneyInitiated: false,
          bureauStatus: BureauStatusEnum.NON_BUREAU,
          journeyType: BureauJourneyTypeEnum.BUREAU_REPORT_EXISTS,
        },
        statusToBeSet: RegistrationStatusEnum.BUREAU_EXIST_VERIFY_OTP,
        otherData,
      });

      return customerRegistration;
    }

    const customerRegistration = await this.updateCustomerRegistration({
      customerRegistration: customerInRegistration,
      customerId,
      statusToBeSet: RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP,
      otherData,
    });

    return customerRegistration;
  }

  private returnActionWithScreen(
    status: RegistrationStatusEnum,
    isApiVersionV2?: boolean,
  ): { action: { screen: RegistrationScreenEnum } } {
    return {
      action: {
        screen: isApiVersionV2
          ? CustomerRegistrationScreenMappingsV2[status]
          : CustomerRegistrationScreenMappings[status],
      },
    };
  }

  public async getAndClearDiscoveryScreenSelectedLender(
    mobile: number,
  ): Promise<LenderEnum | DiscoveryScreenSelectedLenderEnum | null> {
    const customerRegistration = await CustomerRegistration.query()
      .where({ mobile })
      .whereRaw(this.customerRegistrationValidityQuery)
      .first();

    const discoveryScreenSelectedLender = customerRegistration?.meta?.discoveryScreenSelectedLender ?? null;
    if (!customerRegistration || !discoveryScreenSelectedLender) {
      return null;
    }

    await this.clearDiscoveryScreenSelectedLender(customerRegistration);
    return discoveryScreenSelectedLender;
  }

  private async clearDiscoveryScreenSelectedLender(customerRegistration: CustomerRegistration): Promise<void> {
    if (!customerRegistration.meta?.discoveryScreenSelectedLender) {
      return;
    }

    const meta = { ...customerRegistration.meta };
    delete meta.discoveryScreenSelectedLender;
    await CustomerRegistration.validateUpdate(customerRegistration.id, { meta });
    customerRegistration.meta = meta;
  }

  public async getDiscoveryLenderRedirectionScreen(
    customer: Customer,
    discoveryScreenSelectedLender?: LenderEnum | DiscoveryScreenSelectedLenderEnum | null,
    appVersion?: string,
  ): Promise<CustomerScreenEnum | null> {
    if (!discoveryScreenSelectedLender) {
      return null;
    }

    await CustomerService.loadCustomerDetails(customer);

    if (discoveryScreenSelectedLender === DiscoveryScreenSelectedLenderEnum.AUTO) {
      return this.getAssignedLenderRedirectionScreen(customer, appVersion);
    }

    return this.getLenderGetStartedOrDashboardScreen(customer, discoveryScreenSelectedLender, appVersion);
  }

  private async getAssignedLenderRedirectionScreen(
    customer: Customer,
    appVersion?: string,
  ): Promise<CustomerScreenEnum> {
    const lenderDeeplink = customer.meta?.lenderDeeplink;
    const isDeeplinkCustomer =
      customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink &&
      lenderDeeplink?.onboardingAssignment !== OnboardingLenderDeeplinkAssignmentEnum.NONE;

    if (isDeeplinkCustomer) {
      const deeplinkLender = this.mapCreditCardJourneyTypeToLender(lenderDeeplink?.onboardingAssignment);
      if (!deeplinkLender) {
        return CustomerScreenEnum.CUSTOMER_DASHBOARD;
      }
      return this.getLenderGetStartedOrDashboardScreen(customer, deeplinkLender, appVersion);
    }

    let journeyType = customer?.creditCardJourneyType;

    if (customer?.meta?.isEligibleForYesNovio) {
      journeyType = CreditCardJourneyTypeEnum.YES;
    }

    const lender = this.mapCreditCardJourneyTypeToLender(journeyType);
    if (!lender) {
      return CustomerScreenEnum.CUSTOMER_DASHBOARD;
    }

    return this.getLenderGetStartedOrDashboardScreen(customer, lender, appVersion);
  }

  private mapCreditCardJourneyTypeToLender(
    journeyType?: CreditCardJourneyTypeEnum | OnboardingLenderDeeplinkAssignmentEnum,
  ): LenderEnum | null {
    switch (journeyType) {
      case CreditCardJourneyTypeEnum.SBM:
      case CreditCardJourneyTypeEnum.UNIFICATION:
      case OnboardingLenderDeeplinkAssignmentEnum.SBM:
      case OnboardingLenderDeeplinkAssignmentEnum.UNIFICATION_A:
      case OnboardingLenderDeeplinkAssignmentEnum.UNIFICATION_B:
        return LenderEnum.SBM;
      case CreditCardJourneyTypeEnum.DCB:
      case OnboardingLenderDeeplinkAssignmentEnum.DCB:
        return LenderEnum.DCB_NOVIO;
      case CreditCardJourneyTypeEnum.IOB:
      case OnboardingLenderDeeplinkAssignmentEnum.IOB:
        return LenderEnum.IOB_NOVIO;
      case CreditCardJourneyTypeEnum.YES:
      case OnboardingLenderDeeplinkAssignmentEnum.YES:
        return LenderEnum.YES_NOVIO;
      default:
        return null;
    }
  }

  private async getLenderGetStartedOrDashboardScreen(
    customer: Customer,
    lender: LenderEnum,
    appVersion?: string,
  ): Promise<CustomerScreenEnum> {
    const [sbmNovioStatus, yesNovioStatus, dcbNovioStatus, iobNovioStatus] = await Promise.all([
      CustomerScreenViewService.getSbmNovioStatus(customer, appVersion),
      CustomerScreenViewService.getYesNovioStatus(customer),
      CustomerScreenViewService.getDcbNovioStatus(customer, appVersion),
      CustomerScreenViewService.getIobNovioStatus(customer),
    ]);

    const hasAnyLenderInProgress = [sbmNovioStatus, yesNovioStatus, dcbNovioStatus, iobNovioStatus].some(
      (status) => status !== CustomerNovioCardStatus.NOT_INITIATED,
    );

    if (hasAnyLenderInProgress) {
      return CustomerScreenEnum.CUSTOMER_DASHBOARD;
    }
    const sbmVersion = customer.customerSbmLeadDetails?.sbmVersion ?? customer.sbmVersion;
    return NonCardedCustomerCtaService.getLenderApplyScreen(lender, sbmVersion);
  }

  private async isSimBindingRequired(
    customer: Customer,
    simBindingSignature: string,
  ): Promise<{ status: boolean; screen?: CustomerScreenEnum }> {
    const [sbmCustomer, customerSbmSummary] = await Promise.all([
      SbmCustomerDetail.findOneBy({ customerId: customer.id }),
      CustomerSbmSummary.findOneBy({ customerId: customer.id }),
    ]);

    if (sbmCustomer && customerSbmSummary && !customerSbmSummary.cardClosed) {
      const simBindingRequired = await CustomerSimBindingService.checkIfSimBindingRequired(
        sbmCustomer,
        simBindingSignature,
      );

      if (simBindingRequired) {
        return { status: true, screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN };
      }
    }

    const [dcbCustomer, customerDcbSummary] = await Promise.all([
      DcbCustomerDetail.findOneBy({ customerId: customer.id }),
      CustomerDcbSummary.findOneBy({ customerId: customer.id }),
    ]);

    if (dcbCustomer && customerDcbSummary && !customerDcbSummary.cardClosed) {
      const simBindingRequired = await DcbSpenseSimBindingService.checkIfSimBindingRequired(
        dcbCustomer,
        simBindingSignature,
      );

      if (simBindingRequired) {
        return { status: true, screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN };
      }
    }

    const iobCustomer = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    if (iobCustomer) {
      const simBindingRequired = await IobSimBindingService.checkIfSimBindingRequired(iobCustomer, simBindingSignature);

      if (simBindingRequired) {
        return { status: true, screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN };
      }
    }

    return { status: false };
  }

  public async handleUnregisteredCustomerCleverTapEvent(
    payload: HandleUnregisteredCustomerCleverTapEventType,
  ): Promise<{ success: boolean }> {
    try {
      const customer = await CustomerService.getCustomerByMobile(payload.mobile);

      if (!customer) {
        const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(payload.mobile);
        if (!unregisteredCustomer) {
          await UnregisteredCustomer.validateCreate({
            mobile: payload.mobile,
          });
        }
      }
      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
      };
    }
  }

  public async handlerSbmCustomerLeadSource({
    customerLeadId,
    source,
  }: {
    customerLeadId: number;
    source: CustomerLeadSourceTypeEnum;
  }): Promise<{ success: boolean }> {
    const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ credilioLeadId: customerLeadId });
    if (!sbmCustomerDetail) {
      return { success: false };
    }

    await Promise.all([
      SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, { source: source }),
      CleverTapQueue.send({
        customerId: sbmCustomerDetail.customerId,
        sourceType: source,
        step: CleverTapEventEnum.SBM_LEAD_SOURCE,
      }),
      MixPanelQueue.send({
        customerId: sbmCustomerDetail.customerId,
        sourceType: source,
        step: MixPanelEventsEnum.SBM_LEAD_SOURCE,
      }),
    ]);

    return { success: true };
  }

  public async storeName(
    customerId: number,
    simBindingSignature: string,
    fullName: string,
  ): Promise<CustomerDefaultResponseType> {
    const nameParts = this.validateAndParseFullName(fullName);

    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error('Customer not found');
    }
    await Customer.validateUpdate(customer.id, {
      fullName: fullName,
      lastName: nameParts.lastName as string,
    });

    await CustomerTimeline.validateCreate({
      status: RegistrationStatusEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD,
      customerId: customer.id,
    });

    await CustomerTimeline.validateCreate({
      status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
      customerId: customer.id,
    });

    Event.emit('clevertap:onbording_continue', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
      onboardingJourneyType: customer?.meta?.onboardingJourneyType,
    });

    Event.emit('mixpanel:onbording_continue', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
      onboardingJourneyType: customer?.meta?.onboardingJourneyType,
    });

    Event.emit('singular:onbording_continue', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
      onboardingJourneyType: customer?.meta?.onboardingJourneyType,
    });

    Event.emit('customer:fetch_bureau_report', {
      customerId: customer.id,
      isRefresh: false,
    });

    Event.emit('clevertap:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('singular:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('apps_flyer:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('firebase:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('mixpanel:registration_completed', {
      customerId: customer.id,
    });

    const simBindingRequired = await this.isSimBindingRequired(customer, simBindingSignature);

    return {
      id: customerId,
      action: {
        screen: simBindingRequired?.status
          ? CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN
          : CustomerRegistrationScreenMappingsV2[RegistrationStatusEnum.CUSTOMER_REGISTERED],
      },
      customerType: CustomerTypeEnum.NEW,
    };
  }

  public async storePersonalInfo({
    customerId,
    simBindingSignature,
    fullName,
    pan,
    birthDate,
  }: {
    customerId: number;
    simBindingSignature: string;
    fullName: string;
    pan?: string;
    birthDate?: string;
  }): Promise<CustomerDefaultResponseType> {
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error('Customer not found');
    }
    let birthDateObj;

    let allowSingleName = true;
    const customerDetailsCaptureType = customer.meta?.customerDetailsCaptureType;

    if (!customerDetailsCaptureType || customerDetailsCaptureType === CustomerDetailsCaptureTypeEnum.NAME) {
      allowSingleName = false;
    }

    const nameParts = this.validateAndParseFullName(fullName, allowSingleName);

    let panVerificationSource;

    if (customerDetailsCaptureType === CustomerDetailsCaptureTypeEnum.NAME_PAN_DOB) {
      const errorMessages: Record<string, string[]> = {};
      if (!pan) {
        errorMessages.pan = ['PAN is required'];
      }
      if (!birthDate) {
        errorMessages.birthDate = ['Birth date is required'];
      }

      if (!pan || !birthDate) {
        throw new ValidationException(false, errorMessages);
      }

      birthDateObj = DateTime.fromFormat(birthDate, 'yyyy-MM-dd');
      const panVerificationResult = await this.validatePanDetail({
        customer,
        data: {
          name: fullName,
          pan,
          dob: birthDateObj.toFormat('dd/MM/yyyy'),
        },
        ignoreSignzyFailure: false,
        trackEvents: true,
        source: PanValidationFlowEnum.ONBOARDING,
      });

      panVerificationSource = panVerificationResult.isVerified ? PanVerificationSourceEnum.SIGNZY : undefined;
    }

    await Customer.validateUpdate(customer.id, {
      fullName: fullName,
      lastName: nameParts?.lastName,
      pan,
      birthDate: birthDateObj,
      ...(panVerificationSource ? { panVerificationSource } : {}),
    });

    await NovioUpiService.sendUpiCustomerDetailsToKafka({
      novioCode: customer.code,
      fullName: fullName,
    });

    await CustomerTimeline.validateCreate({
      status: RegistrationStatusEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD,
      customerId: customer.id,
    });

    await CustomerTimeline.validateCreate({
      status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
      customerId: customer.id,
    });

    Event.emit('clevertap:onbording_continue', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
      onboardingJourneyType: customer?.meta?.onboardingJourneyType,
      customerDetailsCaptureType: customer?.meta?.customerDetailsCaptureType,
    });

    Event.emit('mixpanel:onbording_continue', {
      customerId: customer.id,
      screenName: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
      onboardingJourneyType: customer?.meta?.onboardingJourneyType,
      customerDetailsCaptureType: customer?.meta?.customerDetailsCaptureType,
    });

    Event.emit('customer:fetch_bureau_report', {
      customerId: customer.id,
      isRefresh: false,
    });

    Event.emit('clevertap:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('singular:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('apps_flyer:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('firebase:registration_completed', {
      customerId: customer.id,
    });
    Event.emit('mixpanel:registration_completed', {
      customerId: customer.id,
    });

    const simBindingRequired = await this.isSimBindingRequired(customer, simBindingSignature);

    return {
      id: customerId,
      action: {
        screen: simBindingRequired?.status
          ? CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN
          : CustomerRegistrationScreenMappingsV2[RegistrationStatusEnum.CUSTOMER_REGISTERED],
      },
      customerType: CustomerTypeEnum.NEW,
    };
  }

  public async customerLeadSbmAttributionMetaDetails(
    customerCode: number,
  ): Promise<{ success: boolean; data: CustomerLeadSbmAttributionMetaDetailsType }> {
    const query = `
    select * from (
      select scd.credilio_lead_id as "credilioLeadId",
      c.code as "novioId",
      sswl.payload->>'tracker_name' as "trackerName",
      sswl.payload->>'tracker_campaign_name' as "campaignName",
      sswl.payload->>'tracker_sub_campaign_id' as "subCampaignId",
      sswl.payload->>'tracker_sub_campaign_name' as "subCampaignName",
      sswl.payload->>'tracker_publisher_id' as "publisherId",
      sswl.payload->>'tracker_publisher_sub_id' as "subPulisherId",
      sswl.payload->>'tracker_event_source' as "eventSource",
      sswl.payload->>'tracker_partner' as "partner",
      sswl.payload->>'tracker_media_source' as "mediaSource",
      sswl.payload->>'tracker_channel' as "channel",
      sswl.payload->>'tracker_campaign_id' as "campaignId",
      ROW_NUMBER() OVER (PARTITION BY scd.customer_id ORDER BY sswl.created_at ASC) as n 
      from ${SbmCustomerDetail.table} scd 
      inner join ${Customer.table} c on c.id = scd.customer_id 
      inner join ${SbmSingularWebhookLog.table} sswl on sswl.customer_code = c.code
      inner join ${AppsFlyerWebhookLog.table} afwl ON afwl.customer_id = c.id
      where c.code = '${customerCode}'
      )
    as temp where n=1`;

    const result = await Database.rawQuery(query);
    const data = result.rows?.[0] as CustomerLeadSbmAttributionMetaDetailsType;

    return {
      success: true,
      data,
    };
  }

  public async validatePanDetail({
    customer,
    data,
    ignoreSignzyFailure = false,
    trackEvents = false,
    source = PanValidationFlowEnum.ONBOARDING,
  }: {
    customer: Customer;
    data: { dob: string; name: string; pan: string };
    ignoreSignzyFailure?: boolean;
    trackEvents?: boolean;
    source?: PanValidationFlowEnum;
  }): Promise<{ isVerified: boolean }> {
    let isVerified = true;
    let failedReason: string | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let errorToThrow: any = null;

    // Check retry limit and get total retry count
    const totalRetryCount = await this.validateSignzyRequestLimit({
      customer,
      data,
      source,
      trackEvents,
    });

    const signzyResponse = await CredilioApi.validatePanDetail(customer.id, data);

    if (signzyResponse.status === CredilioApiStatusEnum.FAILED) {
      isVerified = false;
      failedReason = 'Signzy API failure';

      if (!ignoreSignzyFailure) {
        errorToThrow = new UnProcessableException('Something went wrong, could not verify PAN, please try again');
      }
    } else {
      const panResponse = signzyResponse.response;
      const validationErrors: Record<string, string[]> = {};

      // Validate PAN status
      if (panResponse?.panStatus?.toLowerCase() !== 'e') {
        isVerified = false;
        validationErrors.pan = ['Incorrect PAN, Please enter a valid PAN'];
      }

      if (panResponse?.name === 'N') {
        isVerified = false;
        validationErrors.fullName = ['Enter the name exactly as on your PAN card'];
      }

      // Validate date of birth
      if (panResponse?.dob === 'N') {
        isVerified = false;
        validationErrors.birthDate = ['Enter your date of birth as on your PAN card'];
      }

      // Throw all errors at once if any validation failed
      if (Object.keys(validationErrors).length > 0) {
        failedReason = Object.values(validationErrors).flat().join(', ');
        errorToThrow = new ValidationException(false, validationErrors);
      }
    }

    // Emit events once after all validations
    if (trackEvents) {
      await this.emitPanValidationEvents({
        customerId: customer.id,
        panValidationStatus: isVerified ? 'SUCCESS' : 'FAILED',
        failedReason,
        name: data.name,
        pan: data.pan,
        dob: data.dob,
        retryCount: totalRetryCount,
        source,
      });
    }

    // Throw error if validation failed
    if (errorToThrow) {
      throw errorToThrow;
    }

    return { isVerified };
  }

  private async emitPanValidationEvents({
    customerId,
    panValidationStatus,
    failedReason,
    name,
    pan,
    dob,
    retryCount,
    source,
  }: {
    customerId: number;
    panValidationStatus: string;
    failedReason?: string;
    name: string;
    pan: string;
    dob: string;
    retryCount: number;
    source: PanValidationFlowEnum;
  }): Promise<void> {
    // Determine event names based on source
    const eventNames =
      source === PanValidationFlowEnum.NOVIO_SCORE
        ? {
            mixPanel: MixPanelEventsEnum.MP_NOVIO_SCORE_PI_VALIDATION,
            cleverTap: CleverTapEventEnum.CT_NS_PI_VALIDATION,
            appsFlyer: AppsFlyerEventEnum.APF_NS_PI_VALIDATION,
          }
        : {
            mixPanel: MixPanelEventsEnum.ONBOARDING_PI_SCREEN_VALIDATION,
            cleverTap: CleverTapEventEnum.ONBOARDING_PI_SCREEN_VALIDATION,
            appsFlyer: AppsFlyerEventEnum.APF_ONBOARDING_PI_SCREEN_VALIDATION,
          };

    // MixPanel - without PAN and DOB
    await MixPanelQueue.send({
      customerId,
      panValidationStatus,
      ...(failedReason ? { failedReason } : {}),
      name,
      retryCount,
      step: eventNames.mixPanel,
    });

    // CleverTap - with PAN and DOB
    await CleverTapQueue.send({
      customerId,
      panValidationStatus,
      ...(failedReason ? { failedReason } : {}),
      pan,
      dob,
      name,
      retryCount,
      step: eventNames.cleverTap,
    });

    // AppsFlyer - without PAN and DOB
    await AppsFlyerQueue.send({
      customerId,
      panValidationStatus,
      ...(failedReason ? { failedReason } : {}),
      name,
      retryCount,
      step: eventNames.appsFlyer,
    });
  }

  private async validateSignzyRequestLimit({
    customer,
    data,
    source,
    trackEvents,
  }: {
    customer: Customer;
    data: {
      name: string;
      pan: string;
      dob: string;
    };
    source: PanValidationFlowEnum;
    trackEvents?: boolean;
  }): Promise<number> {
    let dailyRetryCount = customer.meta?.panVerificationTryCount || 0;
    const totalRetryCount = (customer.meta?.panVerificationTotalTryCount || 0) + 1;

    const lastVerificationDate =
      customer.meta?.panLastVerificationTryAt && DateTime.fromISO(customer.meta.panLastVerificationTryAt)?.isValid
        ? DateTime.fromISO(customer.meta.panLastVerificationTryAt)
        : null;

    const today = DateTime.now().startOf('day');

    // Reset daily count if it's a new day
    if (lastVerificationDate && lastVerificationDate < today) {
      dailyRetryCount = 0;
    }

    // Check if max retries reached on the same day
    if (dailyRetryCount >= PAN_VERIFICATION_MAX_TRY_COUNT) {
      const errorMessage = 'Maximum PAN verification attempts exhausted. Please try again tomorrow.';

      // Update total retry count even when limit is exceeded
      const meta = Object.assign({}, customer.meta, {
        panVerificationTotalTryCount: totalRetryCount,
        panLastVerificationTryAt: DateTime.now().toISO(),
      });
      await Customer.validateUpdate(customer.id, { meta });

      // Track event if configured
      if (trackEvents) {
        await this.emitPanValidationEvents({
          customerId: customer.id,
          panValidationStatus: 'FAILED',
          failedReason: errorMessage,
          name: data.name,
          pan: data.pan,
          dob: data.dob,
          retryCount: totalRetryCount,
          source,
        });
      }

      throw new UnProcessableException(errorMessage);
    }

    const meta = Object.assign({}, customer.meta, {
      panVerificationTryCount: dailyRetryCount + 1,
      panVerificationTotalTryCount: totalRetryCount,
      panLastVerificationTryAt: DateTime.now().toISO(),
    });

    await Customer.validateUpdate(customer.id, { meta });

    return totalRetryCount;
  }

  public getLenderSettingsFromDeeplinkType(
    onboardingAssignment?: OnboardingLenderDeeplinkAssignmentEnum,
    existingCreditCardJourneyType?: CreditCardJourneyTypeEnum,
  ): {
    creditCardJourneyType: CreditCardJourneyTypeEnum;
    showSbm: boolean;
    showDcb: boolean;
    showIob: boolean;
    showYesBank: boolean;
    securedCardVariation: SecuredCardVariationEnum | null;
  } | null {
    if (!onboardingAssignment) {
      return null;
    }

    const deeplinkToLenderMapping: DeeplinkLenderMappingReturnType = {
      [OnboardingLenderDeeplinkAssignmentEnum.SBM]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
        showSbm: true,
        showDcb: false,
        showIob: false,
        showYesBank: false,
        securedCardVariation: null,
      },
      [OnboardingLenderDeeplinkAssignmentEnum.DCB]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.DCB,
        showSbm: true,
        showDcb: true,
        showIob: false,
        showYesBank: false,
        securedCardVariation: null,
      },
      [OnboardingLenderDeeplinkAssignmentEnum.YES]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.YES,
        showSbm: true,
        showDcb: false,
        showIob: false,
        showYesBank: false,
        securedCardVariation: null,
      },
      [OnboardingLenderDeeplinkAssignmentEnum.IOB]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.IOB,
        showSbm: false,
        showDcb: false,
        showIob: true,
        showYesBank: false,
        securedCardVariation: null,
      },
      [OnboardingLenderDeeplinkAssignmentEnum.UNIFICATION_A]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.UNIFICATION,
        showSbm: true,
        showDcb: true,
        showIob: false,
        showYesBank: false,
        securedCardVariation: SecuredCardVariationEnum.BENEFIT_VARIATION_A,
      },
      [OnboardingLenderDeeplinkAssignmentEnum.UNIFICATION_B]: {
        creditCardJourneyType: CreditCardJourneyTypeEnum.UNIFICATION,
        showSbm: true,
        showDcb: true,
        showIob: false,
        showYesBank: false,
        securedCardVariation: SecuredCardVariationEnum.LISTING_VARIATION_B,
      },
    };

    if (
      existingCreditCardJourneyType ===
      deeplinkToLenderMapping?.[onboardingAssignment?.toUpperCase()]?.creditCardJourneyType
    ) {
      return null;
    }

    return deeplinkToLenderMapping[onboardingAssignment?.toUpperCase()] || null;
  }

  public async isEligibleForDeeplinkLenderAssignment(customerId: number): Promise<boolean> {
    const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ customerId });
    if (sbmCustomerDetail?.status === CredilioGildStatusEnum.CARD_ISSUED) {
      const sbmSummary = await CustomerSbmSummary.findOneBy({ customerId });
      if (!sbmSummary) {
        return false;
      }
      return sbmSummary.cardClosed;
    }

    const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId });
    if (dcbCustomerDetail?.status === DcbCustomerStatusEnum.CARD_ISSUED) {
      const dcbSummary = await CustomerDcbSummary.findOneBy({ customerId });
      if (!dcbSummary) {
        return false;
      }
      return dcbSummary.cardClosed;
    }

    const yesBankCustomerDetail = await YesBankCustomerDetail.findOneBy({ customerId });
    if (yesBankCustomerDetail?.status === YesCustomerStatusEnum.CARD_ISSUED) {
      return false;
    }

    const sevenDaysAgo = DateTime.now().minus({ days: 7 });

    const sbmOnboardingSummary = await SbmCustomerOnboardingSummary.findOneBy({ customerId });

    if (sbmOnboardingSummary?.lastFdPaymentDate) {
      const lastFdPaymentDate = DateTime.isDateTime(sbmOnboardingSummary.lastFdPaymentDate)
        ? sbmOnboardingSummary.lastFdPaymentDate
        : DateTime.fromJSDate(sbmOnboardingSummary.lastFdPaymentDate as unknown as Date);
      return lastFdPaymentDate > sevenDaysAgo ? false : true;
    }

    const dcbOnboardingSummary = await DcbCustomerOnboardingSummary.findOneBy({ customerId });
    if (dcbOnboardingSummary?.lastFdPaymentDate) {
      const lastFdPaymentDate = DateTime.isDateTime(dcbOnboardingSummary.lastFdPaymentDate)
        ? dcbOnboardingSummary.lastFdPaymentDate
        : DateTime.fromJSDate(dcbOnboardingSummary.lastFdPaymentDate as unknown as Date);
      return lastFdPaymentDate > sevenDaysAgo ? false : true;
    }

    return true;
  }

  public async assignLenderFromDeeplinkType(
    customer: Customer,
    onboardingAssignment: OnboardingLenderDeeplinkAssignmentEnum,
  ): Promise<Record<string, unknown> | void> {
    const lenderSettings = this.getLenderSettingsFromDeeplinkType(onboardingAssignment, customer.creditCardJourneyType);
    if (!lenderSettings) {
      return;
    }

    const isEligible = await this.isEligibleForDeeplinkLenderAssignment(customer.id);
    if (!isEligible) {
      return;
    }

    const lenderDeeplink = Object.assign({}, customer.meta?.lenderDeeplink, {
      onboardingAssignment: onboardingAssignment,
      isReceivedForAssignment: true,
      isReAssignedFromDeepLink: true,
      remark: 'Assigned lender via Deeplink on login',
    });
    const meta = Object.assign({}, customer.meta, {
      lenderDeeplink,
    });

    const updateData: Partial<Customer> = {
      showSbm: lenderSettings.showSbm,
      showDcb: lenderSettings.showDcb,
      showIob: lenderSettings.showIob,
      creditCardJourneyType: lenderSettings.creditCardJourneyType,
      securedCardVariation: lenderSettings.securedCardVariation,
      meta,
    };

    // trigger ct/mp event for lender assignment via deeplink

    await Customer.validateUpdate(customer.id, updateData);

    return lenderDeeplink;
  }
}
export default new CustomerRegistrationService();
