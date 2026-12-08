import Event from '@ioc:Adonis/Core/Event';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DcbSpenseService from 'App/Libraries/DcbSpense';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbWebhookLog from 'App/Models/DcbWebhookLog';
import Mobile from 'App/Models/Mobile';
import {
  CreditCardJourneyTypeEnum,
  CustomerScreenEnum,
  CustomerStatusEnum,
  EmailSourceEnum,
  NovioLenderEnum,
  PanVerificationSourceEnum,
  SpenseLender,
} from 'Contracts/enums/Customer';
import {
  DcbApplicationNextValueEnum,
  DcbCustomerStatusEnum,
  DcbCustomerSubStatusEnum,
  DcbSpenseModuleEnum,
} from 'Contracts/enums/DcbSpense';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { SpenseModuleEnum, SpenseScreenEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { DcbSpenseWebhookBodyType } from 'Contracts/types/DcbSpense';
import { DateTime } from 'luxon';
import CustomerService from './CustomerService';
import CustomerStatusSubStatusMappingService from './CustomerStatusSubStatusMappingService';
import CustomerDevice from 'App/Models/CustomerDevice';
import Customer from 'App/Models/Customer';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import {
  ApplicationCreatedByEnum,
  CredilioApiStatusEnum,
  CredilioStepEnum,
} from 'App/Libraries/CredilioApi/contracts/enum/core';
import { CustomerLeadTypeEnum } from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import {
  DcbSpenseModule,
  DcbStatusDisplayMapping,
  DcbSubStatusAndApplicationNextValueMapping,
  PAN_VERIFICATION_MAX_TRY_COUNT,
} from 'Contracts/constants/DcbSpense';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import CreditCardLeadService from './CreditCardLeadService';
import BureauReport from 'App/Models/BureauReport';
import { validator } from '@ioc:Adonis/Core/Validator';
import DcbSpenseCreateNewLeadValidator from 'App/Validators/CredilioApi/DcbSpenseCreateNewLeadValidator';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import DcbSpenseSimBindingService from './DcbSpenseSimBindingService';
import OfferBannerService from './OfferBannerService';
import Utils from 'App/Utils/Utils';
import DcbSpenseWebhookQueue from 'App/Queues/DcbSpenseWebhookQueue';
import CredilioApi from 'App/Libraries/CredilioApi';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { SecuredCreditCardVariantDepositAmount } from 'Contracts/constants/SecuredCards';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import ReferEarnService from './ReferEarnService';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import { SignzySuccessResponseType } from 'App/Libraries/CredilioApi/Signzy';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export type CustomerDcbGenerateTokenResponseType = {
  success: boolean;
  data?: Partial<{
    type: string;
    token: string;
    message: string;
    url: string;
    alreadyRegisteredMobile: string;
    redirectUrl: string;
  }>;
  action: { screen: string };
};

export type DcbGenerateTokenRequestPayloadType = {
  mobile: number;
  credilioLeadId: number;
};

export type DcbSpenseCustomerOnboardingDetailType = {
  pan: string;
  fullName: string;
  birthDate: string;
  canEditFullName: boolean;
  canEditPan: boolean;
  canEditBirthDate: boolean;
};

class CustomerDcbSpenseService {
  private validateAndParseFullName(fullName: string): {
    firstName: string;
    middleName: string | null;
    lastName: string;
  } {
    const nameParts = fullName?.trim()?.split(' ');

    return {
      firstName: nameParts?.[0],
      middleName: nameParts?.slice(1, -1)?.join(' ') || null,
      lastName: nameParts?.[nameParts?.length - 1],
    };
  }

  private async validateSignzyRequestLimit(customer: Customer): Promise<void> {
    let count = customer.meta?.panVerificationTryCount || 0;

    const lastVerificationTryAt = customer.meta?.panLastVerificationTryAt
      ? DateTime.fromISO(customer.meta?.panLastVerificationTryAt)?.isValid
        ? DateTime.fromISO(customer.meta?.panLastVerificationTryAt).plus({ days: 1 })
        : DateTime.fromJSDate(new Date(customer.meta?.panLastVerificationTryAt))?.isValid
        ? DateTime.fromJSDate(new Date(customer.meta?.panLastVerificationTryAt)).plus({ days: 1 })
        : null
      : null;
    if (lastVerificationTryAt && lastVerificationTryAt >= DateTime.now()) {
      count = 0;
    }
    if (count >= PAN_VERIFICATION_MAX_TRY_COUNT && lastVerificationTryAt && lastVerificationTryAt < DateTime.now()) {
      throw new UnProcessableException(`You have exceeded the limit, please try after some time`);
    }
    const meta = Object.assign({}, customer.meta, {
      panVerificationTryCount: count + 1,
      panLastVerificationTryAt: DateTime.now().toISO(),
    });
    await Customer.validateUpdate(customer.id, { meta });
  }

  private async retryPanValidation(
    customer: Customer,
    data: { dob: string; name: string; pan: string },
  ): Promise<void> {
    await this.validateSignzyRequestLimit(customer);

    const response = await CredilioApi.validatePanDetail(customer.id, data);
    if (response.status === CredilioApiStatusEnum.FAILED) {
      throw new UnProcessableException('Something went wrong, could not verify PAN, please try again');
    }

    this.verifyPanDetailsResponse(response.response);
  }

  private async validatePanDetail(customer: Customer, data: { dob: string; name: string; pan: string }): Promise<void> {
    const isPanDetailsVerifiedAtOnboarding = await CustomerService.isPanDetailsVerifiedAtOnboarding(customer);
    if (isPanDetailsVerifiedAtOnboarding) {
      return;
    }

    const existingCredilioResponse = await CredilioRequestResponseLog.query()
      .where(CredilioRequestResponseLog.columnName('customerId'), customer.id)
      .andWhere(CredilioRequestResponseLog.columnName('step'), CredilioStepEnum.CREDILIO_SIGNZY_API)
      .andWhereNull(CredilioRequestResponseLog.columnName('errorDetails'))
      .orderBy(CredilioRequestResponseLog.columnName('createdAt'), 'desc')
      .first();

    if (existingCredilioResponse) {
      const response = existingCredilioResponse?.response?.data as SignzySuccessResponseType;
      if (response?.panStatus?.toLowerCase() !== 'e') {
        await this.retryPanValidation(customer, data);
        return;
      }

      if (!response?.name || !response?.dob) {
        await this.retryPanValidation(customer, data);
        return;
      }
      if (response?.dob === 'N') {
        await this.retryPanValidation(customer, data);
        return;
      }

      const nameMatches = data.name?.trim().toLowerCase() === customer.fullName?.trim().toLowerCase();
      if (response?.name === 'N' && !nameMatches) {
        await this.retryPanValidation(customer, data);
        return;
      }

      this.verifyPanDetailsResponse(response);
      return;
    }

    await this.retryPanValidation(customer, data);
  }

  public verifyPanDetailsResponse(response?: SignzySuccessResponseType): void {
    if (response?.name === 'N') {
      throw new ValidationException(false, { fullName: ['Enter the name exactly as on your PAN card'] });
    }
    if (response?.dob === 'N') {
      throw new ValidationException(false, { birthDate: ['Enter your date of birth as on your PAN card'] });
    }
    if (response?.panStatus.toLowerCase() !== 'e') {
      throw new ValidationException(false, { pan: ['Incorrect PAN, Please enter a valid PAN'] });
    }
  }

  private async createNewDcbCustomer(
    data: {
      customer: Customer;
      email: string;
      pan: string;
      dob: DateTime;
      termsAndCondition: boolean;
      lastName: string;
      fullName: string;
      emailSource: EmailSourceEnum;
      dcbStatus: DcbCustomerStatusEnum;
      dcbSubStatus: DcbCustomerSubStatusEnum;
      fdAmount?: number;
    },
    dcbSpenseUserId?: string,
    existingDcbCustomerDetailId?: number,
  ): Promise<DcbCustomerDetail> {
    const {
      customer,
      email,
      pan,
      dob,
      fullName,
      lastName,
      emailSource,
      termsAndCondition,
      dcbStatus,
      dcbSubStatus,
      fdAmount,
    } = data;
    const subStatus =
      dcbStatus === DcbCustomerStatusEnum.APPLICATION_REJECTED
        ? dcbSubStatus
        : emailSource === EmailSourceEnum.GOOGLE
        ? DcbCustomerSubStatusEnum.GOOGLE_EMAIL_ID_VERIFIED
        : DcbCustomerSubStatusEnum.MANUAL_EMAIL_ID_ENTERED;

    await Customer.validateUpdate(customer.id, {
      email,
      pan,
      birthDate: dob,
      fullName,
      lastName,
    });
    await customer.refresh();
    const creditCardVariant =
      fdAmount === SecuredCreditCardVariantDepositAmount.PREMIUM
        ? SecuredCreditCardVariantEnum.DCB_PLATINUM
        : fdAmount === SecuredCreditCardVariantDepositAmount.ELITE
        ? SecuredCreditCardVariantEnum.DCB_SELECT
        : fdAmount === SecuredCreditCardVariantDepositAmount.BASIC
        ? SecuredCreditCardVariantEnum.DCB_PLATINUM
        : SecuredCreditCardVariantEnum.DCB_PLATINUM;

    const lead = await CreditCardLeadService.newDcbLead({
      customer,
      subStatus,
      email,
      status: dcbStatus,
      creditCardVariant,
    });

    const existingDcbDetail = existingDcbCustomerDetailId
      ? await DcbCustomerDetail.findOneBy({ id: existingDcbCustomerDetailId })
      : null;

    const leadPayload = {
      email,
      mobile: customer.mobile.mobile,
      termsAndConditions: termsAndCondition,
      termsAndConditionDate: DateTime.now(),
      credilioLeadId: lead.data?.leadId,
      dcbSpenseUserId,
      status: dcbStatus,
      subStatus: dcbSubStatus,
      journeyType: SpenseJourneyTypeEnum.APP,
      source: lead.data?.sourceType,
      creditCardVariant,
      meta: Object.assign({}, existingDcbDetail?.meta, {
        fdAmount: String(fdAmount),
        submitDate: DateTime.now().toISO(),
        ...(lead.attributionSnapshot
          ? {
              leadAttributions: {
                ...lead.attributionSnapshot,
                assignmentDate: lead.attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
              },
            }
          : {}),
      }),
    };

    let dcbCustomerDetails: DcbCustomerDetail | null;

    if (existingDcbCustomerDetailId) {
      dcbCustomerDetails = await DcbCustomerDetail.validateUpdate(existingDcbCustomerDetailId, {
        ...leadPayload,
      });
      if (dcbCustomerDetails) {
        await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.DCB, dcbCustomerDetails.id);
      }
    } else {
      dcbCustomerDetails = await DcbCustomerDetail.validateCreate({
        ...leadPayload,
        ...(customer.meta.userCategory ? { homeJourneyExperience: customer.meta.userCategory } : {}),
        customerId: customer.id,
      });
      await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.DCB, dcbCustomerDetails.id);
    }

    if (
      customer.creditCardJourneyType === CreditCardJourneyTypeEnum.UNIFICATION &&
      customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink &&
      !customer.meta?.lenderDeeplink?.appliedLenderViaUnification
    ) {
      const lenderDeeplink = Object.assign({}, customer.meta?.lenderDeeplink, {
        appliedLenderViaUnification: CreditCardJourneyTypeEnum.DCB,
      });
      const meta = Object.assign({}, customer.meta, { lenderDeeplink });
      await Customer.validateUpdate(customer.id, { meta });
    }

    Event.emit('clevertap:dcb_email_capture', {
      customerId: customer.id,
      email,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.APP,
    });

    Event.emit('mixpanel:dcb_email_capture', {
      customerId: customer.id,
      email,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.APP,
    });

    Event.emit('mixpanel:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
      webhookData: {},
      journeyType: SpenseJourneyTypeEnum.APP,
    });

    const customerLeadData = {
      customerId: customer.id,
      sourceType: lead.data?.sourceType,
      organizationName: lead.data?.organizationName ?? '',
      channelName: lead.data?.channelName ?? '',
      assignedAdvisor: lead.data?.assignedAdvisor ?? '',
    };

    Event.emit('clevertap:dcb_spense_lead_source', {
      ...customerLeadData,
      step: CleverTapEventEnum.DCB_SPENSE_LEAD_SOURCE,
    });

    Event.emit('mixpanel:dcb_spense_lead_source', {
      ...customerLeadData,
      step: MixPanelEventsEnum.DCB_SPENSE_LEAD_SOURCE,
    });

    Event.emit('clevertap:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
      email,
      journeyType: SpenseJourneyTypeEnum.APP,
    });
    Event.emit('apps_flyer:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
    });

    Event.emit('firebase:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
      step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
    });

    await CreditCardLeadService.updateLeadTrackingMeta('dcb', customer.id, lead.data ?? {});

    return dcbCustomerDetails as DcbCustomerDetail;
  }

  public async generateToken(
    authUser: Mobile,
    ip: string,
    {
      termsAndCondition,
      email,
      pan,
      birthDate,
      fullName,
      moduleType,
      emailSource,
      fdAmount,
    }: {
      termsAndCondition: boolean;
      email: string;
      moduleType: DcbSpenseModuleEnum;
      pan: string;
      birthDate: string;
      fullName: string;
      emailSource?: EmailSourceEnum;
      fdAmount?: number;
    },
  ): Promise<CustomerDcbGenerateTokenResponseType> {
    fdAmount = fdAmount ?? SecuredCreditCardVariantDepositAmount.BASIC;
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const termsAndConditionDate = DateTime.now();

    if (customer.status === CustomerStatusEnum.SUSPENDED) {
      return {
        success: false,
        action: {
          screen: CustomerScreenEnum.DCB_SPENSE_NOT_ELIGIBLE_SCREEN,
        },
      };
    }

    let dcbCustomerDetails = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
    const isLeadExpired = dcbCustomerDetails?.status === DcbCustomerStatusEnum.LEAD_EXPIRED;

    if (!dcbCustomerDetails || isLeadExpired) {
      if (!termsAndCondition) {
        throw new UnProcessableException('Please Accept terms and condition to continue!!!');
      }
      if (!pan) {
        throw new ValidationException(false, {
          pan: ['Please provide valid PAN'],
        });
      }

      const customerProfiles = await Customer.findManyBy({ pan });
      /**
       * 1. 3 mobile allowed against pan
       * 2. entryway is - dcb journey & sbm card apply from credilio
       * 3. check which we need to do at both such place -
       * check if more than 3 mobile exist against pan
       *  if yes then does mobile exist in that list
       *  if no, only then throw error
       */
      const existingProfile = customerProfiles.find((profile) => profile.id === authUser.customerId);
      if (!existingProfile && customerProfiles.length >= Utils.MAX_MOBILE_PAN_MAPPING_COUNT) {
        throw new UnProcessableException('Maximum limit reached for this PAN. Please contact support.');
      }

      const nameParts = this.validateAndParseFullName(fullName);
      const dcbSpensePayloadData = await validator.validate(
        new DcbSpenseCreateNewLeadValidator({
          customerId: customer.id,
          termsAndCondition,
          pan: pan,
          email: email,
          birthDate,
          fullName,
          lastName: nameParts?.lastName,
          moduleType,
          emailSource,
        }),
      );
      const dob = dcbSpensePayloadData.birthDate ?? DateTime.fromFormat(birthDate, 'dd/MM/yyyy');
      if (!dob.isValid) {
        throw new ValidationException(false, {
          birthDate: ['Enter a valid Date of Birth'],
        });
      }

      await this.validatePanDetail(customer, { name: fullName, pan, dob: dob.toFormat('dd/MM/yyyy') });

      const preCheckResponse = await DcbSpenseService.checkEligibility(customer, {
        pan,
        email,
        dob,
        name: fullName,
        termsAndConditionDate,
      });
      const dcbSpenseUserId = preCheckResponse.response?.prospectId;
      if (
        !dcbSpenseUserId &&
        preCheckResponse?.response?.code &&
        ['PAN_INVALID:N', 'PAN_INVALID', 'BANKING_ONBOARDING_PAN_INVALID'].includes(preCheckResponse?.response?.code)
      ) {
        throw new ValidationException(false, {
          pan: ['Please enter a valid PAN'],
        });
      } else if (!dcbSpenseUserId && preCheckResponse?.response?.code === 'PAN002') {
        throw new ValidationException(false, {
          fullName: ['Name is not as per PAN'],
        });
      } else if (!dcbSpenseUserId && preCheckResponse?.response?.code === 'BANKING_ONBOARDING_CUSTOMER_EXISTS') {
        dcbCustomerDetails = await this.createNewDcbCustomer(
          {
            customer,
            pan,
            email,
            emailSource: dcbSpensePayloadData.emailSource,
            termsAndCondition,
            fullName,
            lastName: nameParts.lastName,
            dob,
            dcbStatus: DcbCustomerStatusEnum.APPLICATION_REJECTED,
            dcbSubStatus: DcbCustomerSubStatusEnum.EXISTING_DCB_CREDIT_CARD_HOLDER,
            fdAmount,
          },
          undefined,
          isLeadExpired ? dcbCustomerDetails?.id : undefined,
        );
        return {
          success: true,
          data: {
            message: 'Cannot Apply, You are Existing to bank customer',
          },
          action: {
            screen: CustomerScreenEnum.DCB_SPENSE_NOT_ELIGIBLE_SCREEN,
          },
        };
      } else if (!dcbSpenseUserId && preCheckResponse?.response?.code === 'BANKING_ONBOARDING_AGE_RESTRICTION') {
        throw new ValidationException(false, {
          birthDate: [preCheckResponse?.response?.message ?? 'Age should be between 18 and 100'],
        });
      } else if (!dcbSpenseUserId) {
        throw new UnProcessableException('Something went wrong, please try again after some time');
      }

      dcbCustomerDetails = await this.createNewDcbCustomer(
        {
          customer,
          pan,
          email,
          emailSource: dcbSpensePayloadData.emailSource,
          termsAndCondition,
          fullName,
          lastName: nameParts.lastName,
          dob,
          dcbStatus: DcbCustomerStatusEnum.APPLICATION_INCOMPLETE,
          dcbSubStatus: DcbCustomerSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
          fdAmount,
        },
        dcbSpenseUserId,
        isLeadExpired ? dcbCustomerDetails?.id : undefined,
      );
    }

    if (dcbCustomerDetails?.status === DcbCustomerStatusEnum.APPLICATION_REJECTED) {
      return {
        success: true,
        data: {
          message: 'Cannot Apply, You are Existing to bank customer',
        },
        action: {
          screen: CustomerScreenEnum.DCB_SPENSE_NOT_ELIGIBLE_SCREEN,
        },
      };
    }

    const isSimBindingSuccess = await this.ensureDcbSpenseSimBinding(customer, dcbCustomerDetails, email, ip);
    if (!isSimBindingSuccess) {
      throw new UnProcessableException('Something went wrong, please try again later');
    }

    const tokenData = await DcbSpenseService.generateToken({
      customer,
      email: dcbCustomerDetails.email,
      journeyType: SpenseJourneyTypeEnum.APP,
      fdAmount,
    });

    if (tokenData.status === ResponseStatusEnum.FAILED) {
      throw new UnProcessableException(
        'Something went wrong. DCB Bank is down at the moment, Please try again after some time',
      );
    }

    if (!tokenData.response || !tokenData.response?.token) {
      throw new UnProcessableException(
        'Something went wrong. DCB Bank is down at the moment, Please try again after some time',
      );
    }

    return {
      success: true,
      data: {
        token: tokenData.response.token,
        url: this.getDcbSpenseUrl(moduleType, dcbCustomerDetails?.cardId),
        redirectUrl: '',
      },
      action: {
        screen: CustomerScreenEnum.DCB_SPENSE_WEBVIEW,
      },
    };
  }

  private async ensureDcbSpenseSimBinding(
    customer: Customer,
    dcbCustomer: DcbCustomerDetail,
    email: string,
    ip: string,
  ): Promise<boolean> {
    if (
      dcbCustomer.dcbSpenseDeviceBindingStatus &&
      dcbCustomer.simBindingInfo?.ip === ip &&
      dcbCustomer.simBindingInfo?.deviceId
    ) {
      return true;
    }

    const customerDevice = await CustomerDevice.findOneBy({ customerId: customer.id });
    if (!customerDevice) {
      return false;
    }
    const deviceSimBinding = await DcbSpenseService.deviceSimBinding(dcbCustomer, {
      phone: String(dcbCustomer.mobile),
      email: email,
      ip: ip || customerDevice.deviceInfo.ip || dcbCustomer.simBindingInfo.ip,
      deviceUuid: customerDevice.deviceId || dcbCustomer.simBindingInfo.deviceId,
      prospectId: dcbCustomer.dcbSpenseUserId,
      osVersion: String(customerDevice?.deviceInfo?.osVersion || 14),
      model: customerDevice.deviceInfo?.model || '',
      appVersion: customerDevice.deviceInfo.appVersion || '',
      manufacturer: customerDevice.deviceInfo.manufacturer || 'google',
    });

    const isSuccessResponse = deviceSimBinding?.response?.type === 'success';
    await DcbCustomerDetail.validateUpdate(dcbCustomer.id, {
      dcbSpenseDeviceBindingStatus: isSuccessResponse,
    });

    return isSuccessResponse;
  }

  public getDcbSpenseUrl(moduleType: DcbSpenseModuleEnum, cardId?: string): string {
    if (moduleType === DcbSpenseModuleEnum.MANAGE_CARD) {
      if (cardId) {
        return DcbSpenseModule[DcbSpenseModuleEnum.MANAGE_CARD].replace('{CARD_ID}', cardId);
      }
      return DcbSpenseModule[DcbSpenseModuleEnum.DASHBOARD];
    }
    return DcbSpenseModule[moduleType];
  }

  public async getDcbApplicationStatus(authUser: Mobile, simBindingSignature: string): Promise<unknown> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const dcbLeadDetails = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
    let showDcbHeaderBanner = true;
    const dcbHeaderBanner = 'https://cdn.novio.in/banners/novio-dcb-smt-20240725.png';
    const valuePacks = [
      {
        title: 'Pack A',
        contents: 'Shopping, Dining, Travel, & Entertainment voucher worth ₹4049*',
        images: [
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Amazon_Pay/Amazon_Pay2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Big_Basket/Big_Basket2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Uber/Uber2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Myntra/Myntra2134.png',
        ],
      },
      {
        title: 'Pack B',
        contents: 'Shopping, Dining, Travel, & Entertainment voucher worth ₹3899*',
        images: [
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Myntra/Myntra2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Big_Basket/Big_Basket2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Yatra/Yatra2134.png',
          'https://assets.thriwe.com/Thriwe_assests_inventory/Brand-wise/Ajio/Ajio2134.png',
        ],
      },
    ];

    if (dcbLeadDetails) {
      const dcbEventDisplayStatus = await EventStatusSubStatusMapping.query()
        .where(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.DCB_NOVIO)
        .andWhere(EventStatusSubStatusMapping.columnName('status'), dcbLeadDetails.status)
        .if(dcbLeadDetails.subStatus, (query) => {
          query.andWhere(EventStatusSubStatusMapping.columnName('subStatus'), dcbLeadDetails.subStatus || '');
        })
        .first();

      showDcbHeaderBanner = dcbLeadDetails.status !== DcbCustomerStatusEnum.APPLICATION_REJECTED;
      const dcbApplicationStatusMapping = await CustomerStatusSubStatusMappingService.filterOneBy({
        lenderId: LenderEnum.DCB_NOVIO,
        productId: ProductEnum.CREDIT_CARD,
        status: DcbStatusDisplayMapping[dcbLeadDetails.status],
        subStatus: dcbEventDisplayStatus?.displaySubStatus || dcbLeadDetails.subStatus,
        createdBy: ApplicationCreatedByEnum.CUSTOMER,
        leadType: CustomerLeadTypeEnum.UTM,
      });
      const nextAction =
        DcbSubStatusAndApplicationNextValueMapping[dcbLeadDetails?.subStatus as DcbCustomerSubStatusEnum] ||
        DcbApplicationNextValueEnum.COMPLETE_YOUR_APPLICATION;

      if (DcbCustomerStatusEnum.CARD_ISSUED === dcbLeadDetails?.status && dcbLeadDetails.cardIssued) {
        const screenAndAction = await this.getScreenAndActionForDcbBanner({
          dcbLeadDetails,
          simBindingSignature,
        });

        let footerBanner = await OfferBannerService.getDynamicBanner({
          screen: CustomerScreenEnum.DCB_SPENSE,
          type: OfferBannerTypeEnum.FOOTER,
          customerId: customer.id,
        });

        if (!footerBanner.length) {
          footerBanner = await OfferBannerService.getBanner({
            screen: CustomerScreenEnum.DCB_SPENSE,
            type: OfferBannerTypeEnum.FOOTER,
          });
        }

        const manageCardData = {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
          showDcbHeaderBanner,
          title: 'Experience the power of UPI on your card!',
          headerBanner: 'https://cdn.credilio.in/banner/dcb-rupay-06012026-1.png',
          footerBanner,
          email: dcbLeadDetails.email,
          valuePacks,
          TNCLastUpdatedDate: DateTime.now().toISO(),
        };

        if (screenAndAction.simBindingRequired) {
          return {
            ...manageCardData,
            simBindingRequired: true,
            lenderId: SpenseLender.DCB,
            cardId: dcbLeadDetails.creditCardVariant,
            dashboardCta: {
              ctaText: 'Go to Dashboard',
              ctaEnabled: true,
              target: screenAndAction.target,
              targetScreen: screenAndAction.targetScreen,
            },
            action: [
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/pay-bill.png',
                text: 'Pay Bill',
                enable: true,
                target: screenAndAction.target,
                screen: screenAndAction.targetScreen,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/manage-card.png',
                text: 'Manage Card',
                enable: true,
                target: screenAndAction.target,
                screen: screenAndAction.targetScreen,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/transactions.png',
                text: 'Transactions',
                enable: true,
                target: screenAndAction.target,
                screen: screenAndAction.targetScreen,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/enhance-limit.png',
                text: 'Upgrade Limit',
                enable: true,
                target: screenAndAction.target,
                screen: screenAndAction.targetScreen,
              },
            ],
          };
        } else {
          return {
            ...manageCardData,
            simBindingRequired: false,
            dashboardCta: {
              ctaText: 'Go to Dashboard',
              moduleType: SpenseModuleEnum.DASHBOARD,
              enable: true,
              target: screenAndAction.target,
            },
            action: [
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/pay-bill.png',
                text: 'Pay Bill',
                moduleType: SpenseModuleEnum.PAY_NOW,
                enable: true,
                target: screenAndAction.target,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/manage-card.png',
                text: 'Manage Card',
                moduleType: SpenseModuleEnum.MANAGE_CARD,
                enable: true,
                target: screenAndAction.target,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/transactions.png',
                text: 'Transactions',
                moduleType: SpenseModuleEnum.TRANSACTION,
                enable: true,
                target: screenAndAction.target,
              },
              {
                icon: 'https://cdn.credilio.in/static/novio/sbm/enhance-limit.png',
                text: 'Upgrade Limit',
                moduleType: SpenseModuleEnum.UPGRADE_LIMIT,
                enable: true,
                target: screenAndAction.target,
              },
            ],
          };
        }
      }

      return {
        email: dcbLeadDetails?.email ?? null,
        screen: SpenseScreenEnum.IN_PROGRESS,
        lenderId: SpenseLender.DCB,
        cardId: dcbLeadDetails.creditCardVariant,
        valuePacks,
        TNCLastUpdatedDate: DateTime.now().toISO(),
        showDcbHeaderBanner,
        banner: showDcbHeaderBanner ? dcbHeaderBanner : null,
        isNextAction: dcbApplicationStatusMapping?.isClickable,
        nextAction,
        title: dcbApplicationStatusMapping?.displayStatus,
        subTitle: dcbApplicationStatusMapping?.nextValue,
        action: [],
      };
    }

    return {
      email: null,
      screen: SpenseScreenEnum.GETTING_STARTED,
      valuePacks,
      lenderId: SpenseLender.DCB,
      cardId: SecuredCreditCardVariantEnum.DCB_PLATINUM,
      TNCLastUpdatedDate: DateTime.now().toISO(),
      showDcbHeaderBanner: false,
      banner: null,
      is_next_action: false,
      next_action: '',
      tag: '',
      title: '',
      sub_title: '',
      action: [],
      disclaimer: {
        description:
          'If you are an existing customer of DCB Bank (India) kindly use the same registered mobile number and email address to continue',
        disclaimerTextColor: '#250059',
        disclaimerBackgroundColor: '#ECDCFF',
        iconType: 'info',
      },
    };
  }

  public async spenseCustomerJourneyWebhook(webhookResponse: DcbSpenseWebhookBodyType): Promise<{ success: boolean }> {
    try {
      const dcbWebhookLog = await DcbWebhookLog.validateCreate({
        response: webhookResponse,
        retryCount: 0,
      });
      await DcbSpenseWebhookQueue.send({ dcbWebhookLogId: dcbWebhookLog.id });

      return { success: true };
    } catch (error) {
      throw new UnProcessableException('Cannot store the postback, Please retry');
    }
  }

  public async spenseCustomerOnboardingDetail(authUser: Mobile): Promise<DcbSpenseCustomerOnboardingDetailType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const bureauReport = await BureauReport.findOneBy({ customerId: customer.id });
    const isPanVerified =
      customer.panVerificationSource && customer.panVerificationSource === PanVerificationSourceEnum.SIGNZY;
    const pan = customer?.pan ?? bureauReport?.report?.unmaskedPan;
    const birthDate = customer?.birthDate?.toFormat?.('yyyy-MM-dd') ?? bureauReport?.report?.birthDate;
    const isPanDetailsVerifiedAtOnboarding = await CustomerService.isPanDetailsVerifiedAtOnboarding(customer);
    const canEdit = !isPanVerified;

    return {
      pan: pan ?? '',
      fullName: customer.fullName,
      birthDate: birthDate ? DateTime.fromJSDate(new Date(birthDate)).toFormat('dd/MM/yyyy') : '',
      canEditFullName: !isPanDetailsVerifiedAtOnboarding,
      canEditPan: canEdit,
      canEditBirthDate: canEdit,
    };
  }

  public async getScreenAndActionForDcbBanner({
    dcbLeadDetails,
    simBindingSignature,
    disableMpinScreenForVoucher = false,
  }: {
    dcbLeadDetails: DcbCustomerDetail;
    simBindingSignature: string;
    disableMpinScreenForVoucher?: boolean;
  }): Promise<{
    target: OfferBannerTargetEnum;
    targetScreen?: CustomerScreenEnum;
    simBindingRequired?: boolean;
  }> {
    const simBindingRequired = await DcbSpenseSimBindingService.verifySimBindingDetailIsInvalid(
      dcbLeadDetails,
      simBindingSignature,
    );
    if (simBindingRequired || !dcbLeadDetails.simBindingInitiated || !dcbLeadDetails.simBindingCompleted) {
      return {
        simBindingRequired: true,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN,
      };
    }

    if (!dcbLeadDetails.mpinSetup) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
      };
    }

    if (dcbLeadDetails.mpinLocked) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN,
      };
    }

    if (!dcbLeadDetails.isMpinValidated && !disableMpinScreenForVoucher) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.MPIN_SCREEN,
      };
    }

    return {
      simBindingRequired: false,
      target: OfferBannerTargetEnum.WEBVIEW,
    };
  }
}

export default new CustomerDcbSpenseService();
