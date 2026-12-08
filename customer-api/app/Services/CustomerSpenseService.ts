import Event from '@ioc:Adonis/Core/Event';
import { DateTime } from 'luxon';

import SpenseService from 'App/Libraries/Spense';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { SpenseWebhookBodyType } from 'Contracts/types/Spense';
import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CreditCardLeadService from './CreditCardLeadService';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';
import {
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  CustomerSbmTransactionSubTypeEnum,
  CustomerSbmTransactionTypeEnum,
  SbmApplicationNextValueEnum,
  SpenseModuleEnum,
  SpenseScreenEnum,
} from 'Contracts/enums/SbmSpense';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { ApplicationCreatedByEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import { CustomerLeadTypeEnum } from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import CustomerStatusSubStatusMappingService from 'App/Services/CustomerStatusSubStatusMappingService';
import CustomerService from 'App/Services/CustomerService';
import {
  CredilioGidStatusDisplayMapping,
  SbmSubStatusAndApplicationNextValueMapping,
  SpenseModule,
  WipSbmStatuses,
} from 'Contracts/constants/Spense';
import {
  CreditCardJourneyTypeEnum,
  CustomerScreenEnum,
  CustomerStatusEnum,
  EmailSourceEnum,
  NovioLenderEnum,
  SpenseLender,
} from 'Contracts/enums/Customer';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import CustomerSimBindingService from 'App/Services/CustomerSimBindingService';
import OfferBannerService from './OfferBannerService';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import SpenseQueue from 'App/Queues/SpenseQueue';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { SecuredCreditCardVariantDepositAmount } from 'Contracts/constants/SecuredCards';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import ReferEarnService from './ReferEarnService';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import { ValidationException } from '@ioc:Adonis/Core/Validator';

export type CustomerGenerateTokenResponseType = {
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

class CustomerSpenseService {
  public async generateTokenV1(
    authUser: Mobile,
    {
      termsAndCondition,
      email,
      moduleType,
      emailSource,
      fdAmount,
    }: {
      termsAndCondition: boolean;
      email: string;
      moduleType: SpenseModuleEnum;
      emailSource?: EmailSourceEnum;
      fdAmount: number;
    },
    ip: string,
  ): Promise<CustomerGenerateTokenResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    if (!termsAndCondition) {
      throw new UnProcessableException('Please Accept terms and condition to continue!!!');
    }

    if (customer.status === CustomerStatusEnum.SUSPENDED) {
      return {
        success: false,
        action: {
          screen: CustomerScreenEnum.SBM_SMT_UNAVAILABLE_SCREEN,
        },
      };
    }

    const sbmCustomerDetails = await SbmCustomerDetail.findOneBy({ customerId: customer.id });

    return this.generateToken(
      authUser,
      customer,
      sbmCustomerDetails,
      { termsAndCondition, email, moduleType, emailSource, fdAmount },
      ip,
    );
  }

  public async generateToken(
    authUser: Mobile,
    customer: Customer,
    sbmCustomerDetails: SbmCustomerDetail | null,
    {
      termsAndCondition,
      email,
      moduleType,
      emailSource,
      fdAmount,
    }: {
      termsAndCondition: boolean;
      email: string;
      moduleType: SpenseModuleEnum;
      emailSource?: EmailSourceEnum;
      fdAmount: number;
    },
    ip: string,
  ): Promise<CustomerGenerateTokenResponseType> {
    if (!email) {
      if (!sbmCustomerDetails) {
        throw new ValidationException(false, {
          email: ['Email is required'],
        });
      }

      throw new UnProcessableException('We encountered an unexpected error. Please try again later.');
    }

    if (emailSource) {
      Event.emit('clevertap:email_capture', {
        customerId: customer.id,
        email,
        emailSource,
        journeyType: SpenseJourneyTypeEnum.APP,
      });

      Event.emit('mixpanel:email_capture', {
        customerId: customer.id,
        email,
        emailSource,
        journeyType: SpenseJourneyTypeEnum.APP,
      });
    }

    const sbmCustomer = await SbmCustomerDetail.findOneBy({ email });

    if (sbmCustomer) {
      const isSameCustomer = sbmCustomer.customerId === customer.id;
      const isEmailMismatch =
        sbmCustomer.status === CredilioGildStatusEnum.APPLICATION_INCOMPLETE &&
        sbmCustomer.subStatus === CredilioGildSubStatusEnum.EMAIL_MISMATCH;

      if (isSameCustomer && isEmailMismatch && sbmCustomer.email === email) {
        throw new UnProcessableException('Please enter a different email');
      }

      if (!isSameCustomer && isEmailMismatch) {
        throw new UnProcessableException('This email is already in use with other account');
      }
    }

    const isLeadExpired = sbmCustomerDetails?.status === CredilioGildStatusEnum.LEAD_EXPIRED;

    if (!sbmCustomerDetails || isLeadExpired) {
      const subStatus =
        emailSource === EmailSourceEnum.GOOGLE
          ? CredilioGildSubStatusEnum.GOOGLE_EMAIL_ID_VERIFIED
          : CredilioGildSubStatusEnum.MANUAL_EMAIL_ID_ENTERED;

      const sbmVersion = customer.sbmVersion ?? undefined;
      const lead = await CreditCardLeadService.newSbmLead(customer, subStatus, email, false, sbmVersion);

      const cardVariant =
        fdAmount === SecuredCreditCardVariantDepositAmount.BASIC
          ? SecuredCreditCardVariantEnum.SBM_BASIC
          : fdAmount === SecuredCreditCardVariantDepositAmount.PREMIUM
          ? SecuredCreditCardVariantEnum.SBM_PREMIUM
          : undefined;

      const leadPayload = {
        email,
        mobile: customer.mobile.mobile,
        termsAndConditions: termsAndCondition,
        termsAndConditionDate: DateTime.now(),
        credilioLeadId: lead.data?.leadId,
        status: CredilioGildStatusEnum.REGISTRATION,
        subStatus: CredilioGildSubStatusEnum.MOBILE_NUMBER_TO_BE_CONFIRMED,
        journeyType: SpenseJourneyTypeEnum.APP,
        source: lead.data?.sourceType,
        sbmVersion,
        meta: Object.assign({}, sbmCustomerDetails?.meta, {
          cardVariant,
          ...(fdAmount ? { fdAmount: String(fdAmount) } : {}),
          submitDate: DateTime.now().toISO(),
          attributionSource: lead.attributionSource,
          ...(lead.attributionSnapshot
            ? {
                leadAttributions: {
                  ...lead.attributionSnapshot,
                  assignmentDate: lead.attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
                },
              }
            : {}),
          emailSource: emailSource,
        }),
      };

      if (!sbmCustomerDetails) {
        const sbmCustomerDetail = await SbmCustomerDetail.validateCreate({
          ...leadPayload,
          ...(customer.meta.userCategory ? { homeJourneyExperience: customer.meta.userCategory } : {}),
          customerId: customer.id,
        });
        await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.SBM, sbmCustomerDetail.id);
      } else {
        await SbmCustomerDetail.validateUpdate(sbmCustomerDetails.id, { ...leadPayload });
        await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.SBM, sbmCustomerDetails.id);
      }
      await SbmCustomerTimeline.validateCreate({
        customerId: customer.id,
        status: CredilioGildStatusEnum.REGISTRATION,
        subStatus,
      });

      await SbmCustomerTimeline.validateCreate({
        customerId: customer.id,
        status: CredilioGildStatusEnum.REGISTRATION,
        subStatus: CredilioGildSubStatusEnum.MOBILE_NUMBER_TO_BE_CONFIRMED,
      });

      if (
        customer.creditCardJourneyType === CreditCardJourneyTypeEnum.UNIFICATION &&
        customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink &&
        !customer.meta?.lenderDeeplink?.appliedLenderViaUnification
      ) {
        const lenderDeeplink = Object.assign({}, customer.meta?.lenderDeeplink, {
          appliedLenderViaUnification: CreditCardJourneyTypeEnum.SBM,
        });
        const meta = Object.assign({}, customer.meta, { lenderDeeplink });
        await Customer.validateUpdate(customer.id, { meta });
      }

      const customerLeadData = {
        customerId: customer.id,
        sourceType: lead.data?.sourceType,
        organizationName: lead.data?.organizationName ?? '',
        channelName: lead.data?.channelName ?? '',
        assignedAdvisor: lead.data?.assignedAdvisor ?? '',
        sbmVersion,
        email,
      };

      Event.emit('clevertap:sbm_lead_source', {
        ...customerLeadData,
        step: CleverTapEventEnum.SBM_LEAD_SOURCE,
      });

      Event.emit('mixpanel:sbm_lead_source', {
        ...customerLeadData,
        step: MixPanelEventsEnum.SBM_LEAD_SOURCE,
      });

      Event.emit('clevertap:sbm_journey_started', {
        customerId: customer.id,
        name: customer.fullName,
        webhookData: {},
        email,
        sbmVersion,
        journeyType: SpenseJourneyTypeEnum.APP,
      });

      Event.emit('apps_flyer:sbm_journey_started', {
        customerId: customer.id,
        name: customer.fullName,
        webhookData: {},
      });
      Event.emit('firebase:sbm_journey_started', {
        customerId: customer.id,
        name: customer.fullName,
        webhookData: {},
        step: FirebaseAnalyticsEventEnum.FB_JOURNEY_STARTED,
      });

      Event.emit('mixpanel:sbm_journey_started', {
        customerId: customer.id,
        name: customer.fullName,
        step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
        webhookData: {},
        sbmVersion,
        journeyType: SpenseJourneyTypeEnum.APP,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.SBM_JOURNEY_STARTED,
        status: 'success',
        attributes: { customerId: customer.id },
        payload: {
          email,
          leadId: lead.data?.leadId,
          sourceType: lead.data?.sourceType,
          organizationName: lead.data?.organizationName,
          channelName: lead.data?.channelName,
          assignedAdvisor: lead.data?.assignedAdvisor,
          sbmVersion,
          journeyType: SpenseJourneyTypeEnum.APP,
          isReApplyAfterExpiry: isLeadExpired,
          ip,
        },
      });

      await CreditCardLeadService.updateLeadTrackingMeta('sbm', customer.id, lead.data ?? {});
    }

    if (
      sbmCustomerDetails &&
      sbmCustomerDetails.mobile !== customer.mobile.mobile &&
      sbmCustomerDetails.subStatus !== CredilioGildSubStatusEnum.PHONE_MISMATCH
    ) {
      return {
        success: false,
        data: {
          alreadyRegisteredMobile: '*****' + String(sbmCustomerDetails.mobile).substring(6, 10),
        },
        action: {
          screen: CustomerScreenEnum.SBM_SMT_MOBILE_MISMATCHED_SCREEN,
        },
      };
    }

    if (sbmCustomerDetails && sbmCustomerDetails.email !== email) {
      await SbmCustomerDetail.validateUpdate(sbmCustomerDetails.id, { email });
    }

    if (sbmCustomerDetails && sbmCustomerDetails.mobile !== customer.mobile.mobile) {
      await SbmCustomerDetail.validateUpdate(sbmCustomerDetails.id, { mobile: customer.mobile.mobile });
    }

    const tokenData = await SpenseService.generateToken({
      customer,
      email,
      moduleType,
      journeyType: SpenseJourneyTypeEnum.APP,
      cardId: sbmCustomerDetails?.cardId,
    });

    if (tokenData.status === ResponseStatusEnum.FAILED) {
      throw new UnProcessableException('Something went wrong. Please try again later');
    }

    if (!tokenData.response || !tokenData.response?.token) {
      throw new UnProcessableException('Something went wrong. Please try again');
    }

    if (sbmCustomerDetails && sbmCustomerDetails.cardIssued && !sbmCustomerDetails.spenseDeviceBindingStatus) {
      const isSimBindingSuccess = await this.ensureSpenseSimBinding(authUser, sbmCustomerDetails, email, ip);
      if (!isSimBindingSuccess) {
        throw new UnProcessableException('Something went wrong, please try again later');
      }
    }

    return {
      success: true,
      data: {
        token: tokenData.response.token,
        url: this.getSpenseUrl(moduleType, sbmCustomerDetails?.cardId),
        redirectUrl: tokenData.redirectUrl,
      },
      action: {
        screen: CustomerScreenEnum.SBM_SMT_WEBVIEW,
      },
    };
  }

  public async spenseCustomerJourneyWebhook(webhookData: SpenseWebhookBodyType): Promise<{ success: boolean }> {
    try {
      const spenseWebhookLog = await SpenseWebhookLog.validateCreate({ response: webhookData, retryCount: 0 });
      await SpenseQueue.send(spenseWebhookLog);
      return { success: true };
    } catch (error) {
      const message = Utils.collectionToString(error.messages);
      throw new UnProcessableException('Cannot store the postback :: ', message);
    }
  }

  public async getSbmApplicationStatus(authUser: Mobile, simBindingSignature: string): Promise<void | unknown> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    let showSbmHeaderBanner = customer.showSbm;

    await customer.load('customerSbmLeadDetails');
    await customer.load('customerSbmSummary');

    const sbmLeadDetails = customer.customerSbmLeadDetails;

    const sbmHeaderBanner = 'https://cdn.novio.in/banners/novio-sbm-smt-20240725.png';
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

    if (sbmLeadDetails) {
      let displaySubStatus = null;
      if (sbmLeadDetails.status && sbmLeadDetails.subStatus) {
        const eventStatusSubStatus = await EventStatusSubStatusMapping.findOneBy({
          lenderId: LenderEnum.CREDILIO_GILD,
          status: sbmLeadDetails.status,
          subStatus: sbmLeadDetails.subStatus,
        });
        displaySubStatus = eventStatusSubStatus ? eventStatusSubStatus.displaySubStatus : null;
      }

      showSbmHeaderBanner = sbmLeadDetails.status !== CredilioGildStatusEnum.APPLICATION_REJECTED;

      const sbmApplicationStatusMapping = await CustomerStatusSubStatusMappingService.filterOneBy({
        lenderId: LenderEnum.CREDILIO_GILD,
        productId: ProductEnum.CREDIT_CARD,
        status: CredilioGidStatusDisplayMapping[sbmLeadDetails.status],
        subStatus: displaySubStatus,
        createdBy: ApplicationCreatedByEnum.CUSTOMER,
        leadType: CustomerLeadTypeEnum.UTM,
      });
      const nextAction =
        SbmSubStatusAndApplicationNextValueMapping[sbmLeadDetails?.subStatus as CredilioGildSubStatusEnum] ||
        SbmApplicationNextValueEnum.COMPLETE_YOUR_APPLICATION;

      if (WipSbmStatuses.includes(sbmLeadDetails?.status)) {
        if (
          customer.mobile.mobile !== sbmLeadDetails.mobile &&
          sbmLeadDetails.subStatus === CredilioGildSubStatusEnum.PHONE_MISMATCH
        ) {
          return {
            email: sbmLeadDetails?.email ?? null,
            screen: SpenseScreenEnum.GETTING_STARTED,
            valuePacks,
            TNCLastUpdatedDate: DateTime.now().toISO(),
            showSbmHeaderBanner,
            banner: showSbmHeaderBanner ? sbmHeaderBanner : null,
            isNextAction: sbmApplicationStatusMapping?.isClickable,
            nextAction,
            title: '',
            action: [],
          };
        } else if (
          [CredilioGildSubStatusEnum.PHONE_MISMATCH, CredilioGildSubStatusEnum.EMAIL_MISMATCH].includes(
            sbmLeadDetails.subStatus as CredilioGildSubStatusEnum,
          )
        ) {
          return {
            email: sbmLeadDetails?.email ?? null,
            screen: SpenseScreenEnum.GETTING_STARTED,
            valuePacks,
            TNCLastUpdatedDate: DateTime.now().toISO(),
            showSbmHeaderBanner,
            banner: showSbmHeaderBanner ? sbmHeaderBanner : null,
            isNextAction: sbmApplicationStatusMapping?.isClickable,
            nextAction,
            title: sbmApplicationStatusMapping?.displayStatus,
            subTitle: sbmApplicationStatusMapping?.nextValue,
            action: [],
            subStatus: sbmLeadDetails.subStatus,
          };
        } else {
          return {
            email: sbmLeadDetails?.email ?? null,
            screen: SpenseScreenEnum.IN_PROGRESS,
            valuePacks,
            TNCLastUpdatedDate: DateTime.now().toISO(),
            showSbmHeaderBanner,
            banner: showSbmHeaderBanner ? sbmHeaderBanner : null,
            isNextAction: sbmApplicationStatusMapping?.isClickable,
            nextAction,
            title: sbmApplicationStatusMapping?.displayStatus,
            subTitle: sbmApplicationStatusMapping?.nextValue,
            action: [],
          };
        }
      } else if (sbmLeadDetails.status === CredilioGildStatusEnum.APPLICATION_REJECTED) {
        return {
          email: sbmLeadDetails?.email ?? null,
          screen: SpenseScreenEnum.APPLICATION_REJECTED,
          valuePacks,
          TNCLastUpdatedDate: DateTime.now().toISO(),
          showSbmHeaderBanner: false,
          banner: showSbmHeaderBanner ? sbmHeaderBanner : null,
          isNextAction: false,
          nextAction: '',
          title: '',
          subTitle: '',
          action: [],
        };
      } else if (sbmLeadDetails.status === CredilioGildStatusEnum.CARD_ISSUED && sbmLeadDetails.cardIssued) {
        const screenAndAction = await this.getScreenAndActionForSbmBanner({
          sbmLeadDetails,
          simBindingSignature,
        });

        let footerBanner = await OfferBannerService.getDynamicBanner({
          screen: CustomerScreenEnum.SBM_SMT,
          type: OfferBannerTypeEnum.FOOTER,
          customerId: customer.id,
        });

        if (!footerBanner.length) {
          footerBanner = await OfferBannerService.getBanner({
            screen: CustomerScreenEnum.SBM_SMT,
            type: OfferBannerTypeEnum.FOOTER,
          });
        }

        const manageCardData = {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
          showSbmHeaderBanner,
          title: 'Experience the power of UPI on your card!',
          headerBanner: 'https://cdn.credilio.in/banner/sbm-rupay-22042925.png',
          footerBanner,
          email: sbmLeadDetails.email,
          valuePacks,
          TNCLastUpdatedDate: DateTime.now().toISO(),
        };

        if (
          screenAndAction.simBindingRequired &&
          customer?.customerSbmSummary &&
          !customer.customerSbmSummary.cardClosed
        ) {
          return {
            ...manageCardData,
            simBindingRequired: true,
            lenderId: SpenseLender.SBM,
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
    }

    return {
      email: sbmLeadDetails?.email ?? null,
      screen: SpenseScreenEnum.GETTING_STARTED,
      valuePacks,
      TNCLastUpdatedDate: DateTime.now().toISO(),
      showSbmHeaderBanner,
      banner: showSbmHeaderBanner ? sbmHeaderBanner : null,
      is_next_action: false,
      next_action: '',
      tag: '',
      title: '',
      sub_title: '',
      action: [],
      disclaimer: {
        description:
          'If you are an existing customer of SBM Bank (India) kindly use the same registered mobile number and email address to continue',
        disclaimerTextColor: '#250059',
        disclaimerBackgroundColor: '#ECDCFF',
        iconType: 'info',
      },
    };
  }

  public async getScreenAndActionForSbmBanner({
    sbmLeadDetails,
    simBindingSignature,
    disableMpinScreenForVoucher = false,
  }: {
    sbmLeadDetails: SbmCustomerDetail;
    simBindingSignature: string;
    disableMpinScreenForVoucher?: boolean;
  }): Promise<{
    target: OfferBannerTargetEnum;
    targetScreen?: CustomerScreenEnum;
    simBindingRequired?: boolean;
  }> {
    const simBindingRequired = await CustomerSimBindingService.verifySimBindingDetailIsInvalid(
      sbmLeadDetails,
      simBindingSignature,
    );
    if (simBindingRequired || !sbmLeadDetails.simBindingInitiated || !sbmLeadDetails.simBindingCompleted) {
      return {
        simBindingRequired: true,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN,
      };
    }

    if (!sbmLeadDetails.mpinSetup) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
      };
    }

    if (sbmLeadDetails.mpinLocked) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN,
      };
    }

    if (!sbmLeadDetails.isMpinValidated && !disableMpinScreenForVoucher) {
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

  public getSpenseUrl(moduleType: SpenseModuleEnum, cardId?: string): string {
    if (moduleType === SpenseModuleEnum.MANAGE_CARD) {
      if (cardId) {
        return SpenseModule.MANAGE_CARD.replace('{CARD_ID}', cardId);
      }
      return SpenseModule.DASHBOARD;
    }
    return SpenseModule[moduleType];
  }

  private async ensureSpenseSimBinding(
    customer: Mobile,
    sbmCustomer: SbmCustomerDetail,
    email: string,
    ip: string,
  ): Promise<boolean> {
    if (sbmCustomer.spenseDeviceBindingStatus) {
      return true;
    }

    const simbindingresponse = await SpenseService.deviceSimBinding(customer.customerId, {
      phone: String(customer.mobile),
      email,
      ip: sbmCustomer.simBindingInfo?.ip ?? ip ?? '',
      deviceUuid: sbmCustomer.simBindingInfo?.deviceId ?? '',
    });

    const isSuccessResponse = simbindingresponse?.response?.type === 'success';
    await SbmCustomerDetail.validateUpdate(sbmCustomer.id, {
      spenseDeviceBindingStatus: isSuccessResponse,
    });

    return isSuccessResponse;
  }

  public async calculateCustomerLedgerSummary(
    customerId: number,
    customerSbmTransactionLedgerDetails: {
      type: CustomerSbmTransactionTypeEnum;
      subType: CustomerSbmTransactionSubTypeEnum;
      transactionValue: number;
      creditLimit: number;
    },
  ): Promise<{
    totalUtilized: number;
    totalUtilization: number;
    availableLimit: number;
    numberOfTransactions: number;
  }> {
    const transactionsLedger = await CustomerSbmTransactionLedger.query()
      .where(CustomerSbmTransactionLedger.queryColumn('customerId'), customerId)
      .orderBy(CustomerSbmTransactionLedger.queryColumn('createdAt'));

    let creditTotal = 0;
    let debitTotal = 0;
    let numberOfTransactions = 0;

    for (const ledger of transactionsLedger) {
      if (ledger.type === CustomerSbmTransactionTypeEnum.CREDIT) {
        creditTotal += ledger.transactionValue;
      } else if (ledger.type === CustomerSbmTransactionTypeEnum.DEBIT) {
        debitTotal += ledger.transactionValue;
        numberOfTransactions += 1;
      }
    }

    const { type, transactionValue, creditLimit } = customerSbmTransactionLedgerDetails;

    if (type === CustomerSbmTransactionTypeEnum.CREDIT) {
      creditTotal += transactionValue;
    } else if (type === CustomerSbmTransactionTypeEnum.DEBIT) {
      debitTotal += transactionValue;
      numberOfTransactions += 1;
    }

    // Since threshold credits are not recorded in the ledger, calculate net utilization as debits minus credits
    let totalUtilized = debitTotal - creditTotal;
    totalUtilized = Math.max(0, totalUtilized);

    const totalUtilization = Math.round((totalUtilized / creditLimit) * 100);

    return {
      totalUtilized: totalUtilized,
      totalUtilization,
      availableLimit: Math.max(0, creditLimit - totalUtilized),
      numberOfTransactions,
    };
  }

  public async getCustomerSbmSpends(customerId: number): Promise<{
    currentMonthSpends: number;
    lastMonthSpends: number;
    monthBeforeLastSpends: number;
    lastThreeMonthSpends: number;
    lastSixMonthSpends: number;
    lastTwelveMonthSpends: number;
  }> {
    const now = DateTime.now();
    const todayEnd = now.endOf('day');

    const monthRanges = {
      currentMonth: {
        start: now.startOf('month'),
        end: todayEnd,
      },
      last1: {
        start: now.minus({ months: 1 }).startOf('month'),
        end: now.minus({ months: 1 }).endOf('month'),
      },
      last2: {
        start: now.minus({ months: 2 }).startOf('month'),
        end: now.minus({ months: 2 }).endOf('month'),
      },
      last3: {
        start: now.minus({ months: 3 }).startOf('month'),
        end: todayEnd,
      },
      last6: {
        start: now.minus({ months: 6 }).startOf('month'),
        end: todayEnd,
      },
      last12: {
        start: now.minus({ months: 12 }).startOf('month'),
        end: todayEnd,
      },
    };

    const transactionsLedger = await CustomerSbmTransactionLedger.query()
      .where(CustomerSbmTransactionLedger.queryColumn('customerId'), customerId)
      .andWhere(CustomerSbmTransactionLedger.queryColumn('type'), CustomerSbmTransactionTypeEnum.DEBIT)
      .andWhereBetween(CustomerSbmTransactionLedger.queryColumn('createdAt'), [
        monthRanges.last12.start.toJSDate(),
        monthRanges.last12.end.toJSDate(),
      ]);

    const spendsDetails = {
      currentMonthSpends: 0,
      lastMonthSpends: 0,
      monthBeforeLastSpends: 0,
      lastThreeMonthSpends: 0,
      lastSixMonthSpends: 0,
      lastTwelveMonthSpends: 0,
    };

    for (const ledger of transactionsLedger) {
      const createdAt = ledger.createdAt;
      const value = Number(ledger.transactionValue) || 0;

      if (createdAt >= monthRanges.currentMonth.start && createdAt <= monthRanges.currentMonth.end) {
        spendsDetails.currentMonthSpends += value;
      }
      if (createdAt >= monthRanges.last1.start && createdAt <= monthRanges.last1.end) {
        spendsDetails.lastMonthSpends += value;
      }
      if (createdAt >= monthRanges.last2.start && createdAt <= monthRanges.last2.end) {
        spendsDetails.monthBeforeLastSpends += value;
      }
      if (createdAt >= monthRanges.last3.start && createdAt <= monthRanges.last3.end) {
        spendsDetails.lastThreeMonthSpends += value;
      }
      if (createdAt >= monthRanges.last6.start && createdAt <= monthRanges.last6.end) {
        spendsDetails.lastSixMonthSpends += value;
      }
      if (createdAt >= monthRanges.last12.start && createdAt <= monthRanges.last12.end) {
        spendsDetails.lastTwelveMonthSpends += value;
      }
    }

    return spendsDetails;
  }
}

export default new CustomerSpenseService();
