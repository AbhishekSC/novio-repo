import Mobile from 'App/Models/Mobile';
import YesBankSimBinding from 'App/Models/YesBankSimBinding';
import CustomerService from './CustomerService';
import {
  CustomerEmploymentTypeEnum,
  CustomerScreenEnum,
  CustomerStatusEnum,
  NovioLenderEnum,
} from 'Contracts/enums/Customer';
import { YesBankCreditCardStepEnum } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import YesBankCustomerActionLogs from 'App/Models/YesBankCustomerActionLogs';
import { StatusResponseType } from 'Contracts/types/SimBinding';
import YesBankCustomerToken from 'App/Models/YesBankCustomerToken';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import {
  YesBankCreditCardSubStatusEnum,
  YesBankCustomerTokenEnum,
  YesCustomerStatusEnum,
} from 'Contracts/enums/YesBankEnum';
import Customer from 'App/Models/Customer';
import YesBankCustomerService from './YesBankCustomerService';
import CreditCardLeadService from './CreditCardLeadService';
import { DateTime } from 'luxon';
import Env from '@ioc:Adonis/Core/Env';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import { RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import {
  CustomerCreditCardSourceEnum,
  SecuredCreditCardVariantEnum,
  YesBankCardTypeEnum,
} from 'Contracts/enums/CustomerCreditCard';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import { CustomerType } from './AdminReportDownloadLogService';
import { randomUUID } from 'crypto';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { LenderEnum } from 'Contracts/enums/Lender';
import ReferEarnService from './ReferEarnService';
import RecommendationService from './RecommendationService';
import NovioUpiService from './Upi/NovioUpiService';

export type YesBankCustomerCreationDataPayload = {
  credilioLeadId: number;
  mobile: number;
  productCode: string;
  pan?: string;
  fullName: string;
  employmentType: CustomerEmploymentTypeEnum;
  birthDate?: string;
  netMonthlySalary?: number;
  annualIncome?: number;
  gender?: GenderEnum;
  pincode: number;
  credilioCustomerId?: number;
  status: YesCustomerStatusEnum;
  subStatus?: YesBankCreditCardSubStatusEnum;
  gclId?: string;
  source?: string;
  creditCardVariant?: SecuredCreditCardVariantEnum;
  cardName?: string;
  leadDate?: string;
  advisorCode?: string;
  assignedAdvisor?: string;
  organizationCode?: string;
  organizationName?: string;
  currentRelationshipManagerName?: string;
  regionalSalesManagerName?: string;
  channelName?: string;
  submitDate?: string;
  cardIssuedDate?: string;
};

class YesBankSimBindingService {
  public async getSimBindingStatus(authUser: Mobile, deviceId: string): Promise<StatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const { mobile } = authUser;
    const isDeviceIdExist = await YesBankSimBinding.query()
      .where(YesBankSimBinding.queryColumn('deviceId'), deviceId)
      .andWhere(YesBankSimBinding.queryColumn('mobile'), mobile)
      .andWhere(YesBankSimBinding.queryColumn('customerId'), customer.id)
      .first();

    if (!isDeviceIdExist) {
      return {
        success: false,
        error: true,
        message: 'Device ID Not Exist',
        action: {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
        },
      };
    } else {
      return {
        success: true,
        error: false,
        message: 'Device ID exists for the customer',
      };
    }
  }

  public async storeSimBindingStatus(authUser: Mobile, deviceId: string): Promise<StatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const { mobile } = authUser;

    const isDeviceIdExist = await YesBankSimBinding.findOneBy({
      deviceId: deviceId,
      mobile: mobile,
      customerId: customer.id,
    });

    if (!isDeviceIdExist) {
      await YesBankSimBinding.create({
        mobile,
        deviceId,
        customerId: customer.id,
      });

      Event.emit('clevertap:yes_sim_binding_success', {
        customerId: customer.id,
        step: CleverTapEventEnum.YES_SIM_BINDING_SUCCESS,
      });

      Event.emit('mixpanel:yes_sim_binding_success', {
        customerId: customer.id,
        step: MixPanelEventsEnum.YES_SIM_BINDING_SUCCESS,
      });

      return {
        success: true,
        error: false,
        message: 'Sim binding status stored successfully',
        action: {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
        },
      };
    } else {
      return {
        success: true,
        error: false,
        message: 'Device ID already exists for the customer',
      };
    }
  }

  public async getConsentStatus(authUser: Mobile, cardType?: YesBankCardTypeEnum): Promise<StatusResponseType> {
    const customerDetail = await YesBankCustomerDetail.query()
      .where(YesBankCustomerDetail.queryColumn('mobile'), authUser.mobile)
      .first();

    const { isConsentVerified, isCardActivated } = this.getConsentAndActivationStatusByCardType(
      customerDetail,
      cardType,
    );

    if (!isConsentVerified) {
      return {
        success: false,
        error: true,
        isCardActivated,
        message: 'Consent is not verified',
        action: {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
        },
      };
    } else {
      return {
        success: true,
        error: false,
        isCardActivated,
        message: 'Consent is verified',
        action: {
          screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN,
        },
      };
    }
  }

  public async storeConsentStatus(
    authUser: Mobile,
    consentToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<StatusResponseType> {
    try {
      const yesBankCustomerDetail = await YesBankCustomerDetail.query()
        .where(YesBankCustomerDetail.queryColumn('mobile'), authUser.mobile)
        .first();

      if (!yesBankCustomerDetail) {
        throw new UnProcessableException('Customer details not found');
      }

      const applicationReferenceNumber = this.getApplicationReferenceByCardType(yesBankCustomerDetail, cardType);

      const request = {
        mobileNumber: authUser.mobile,
        userVerificationToken: consentToken,
        applicationReferenceNumber,
        partnerReferenceNumber,
        productCode: this.getProductCodeByCardType(yesBankCustomerDetail, cardType),
      };

      await YesBankCustomerService.CCConsentRegistration(yesBankCustomerDetail.id, request, authUser, cardType);

      await YesBankCustomerToken.create({
        yesBankCustomerDetailId: yesBankCustomerDetail.id,
        type: YesBankCustomerTokenEnum.USER_CONSENT,
        token: consentToken,
      });

      return {
        success: true,
        error: false,
        message: 'Consent updated',
        action: { screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN },
      };
    } catch (error) {
      return { success: false, error: true, message: error.responseMessage };
    }
  }

  public async storeYesBankCustomerLogs(
    authUser: Mobile,
    step: YesBankCreditCardStepEnum,
    meta: Record<string, unknown> = {},
  ): Promise<void> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await YesBankCustomerActionLogs.validateCreate({ customerId: customer.id, step: step, meta });
  }

  public async storeCustomerDetails(payload: YesBankCustomerCreationDataPayload): Promise<StatusResponseType> {
    try {
      const subStatus = payload.subStatus ? { subStatus: payload.subStatus } : {};

      const {
        credilioLeadId,
        mobile,
        productCode,
        pan,
        fullName,
        netMonthlySalary,
        annualIncome,
        employmentType,
        birthDate,
        credilioCustomerId,
        gender,
        pincode,
        status,
        gclId,
        source,
        creditCardVariant,
        cardName,
        leadDate,
        advisorCode,
        assignedAdvisor,
        organizationCode,
        organizationName,
        currentRelationshipManagerName,
        regionalSalesManagerName,
        channelName,
        submitDate,
        cardIssuedDate,
      } = payload;
      const isEligibleForSbmNovio = true;
      const isEligibleForYesNovio = true;
      let existingCustomer: Customer | null = null;
      const existingMobile = await Mobile.findOneBy({ mobile });

      if (existingMobile) {
        existingCustomer = await Customer.findOneBy({ id: existingMobile.customerId });
      }

      const customerDataPayload = {
        fullName,
        firstName: fullName.split(' ').shift(),
        lastName: fullName.includes(' ') ? fullName.split(' ').pop() : undefined,
        netMonthlySalary,
        annualIncome,
        employmentType,
        gender,
        credilioCustomerId,
        pincode,
        birthDate: birthDate ? DateTime.fromFormat(birthDate, 'dd-MM-yyyy') : undefined,
      };

      if (existingCustomer) {
        const existingMeta = Object.assign({}, existingCustomer.meta, {
          isEligibleForSbmNovio,
          isEligibleForYesNovio,
        });

        const customerByPan = pan
          ? await Customer.query().where({ pan }).whereNot({ id: existingCustomer.id }).first()
          : null;

        let customer = customerByPan;
        if (customerByPan) {
          await Customer.validateUpdate(existingCustomer.id, {
            ...(pan ? { pan } : {}),
            showYesBank: true,
            meta: existingMeta,
          });
        } else {
          customer = await Customer.validateUpdate(existingCustomer.id, {
            ...customerDataPayload,
            showYesBank: true,
            meta: existingMeta,
          });
        }

        const existingYesBankDetail = await YesBankCustomerDetail.findOneBy({ customerId: existingCustomer.id });
        const yesBankDetailPayload = {
          credilioLeadId,
          mobile,
          productCode,
          status,
          ...(status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
          ...subStatus,
          source,
          termsAndCondition: true,
          termsAndConditionDate: DateTime.now(),
          gclId: gclId ?? '',
          ...(creditCardVariant ? { creditCardVariant } : {}),
        };

        if (!existingYesBankDetail) {
          const yesBankCustomerDetail = await YesBankCustomerDetail.validateCreate({
            ...yesBankDetailPayload,
            customerId: existingCustomer.id,
            meta: cardName ? { cardName } : {},
          });
          await ReferEarnService.handleJourneyStarted(
            existingCustomer.id,
            NovioLenderEnum.YES,
            yesBankCustomerDetail.id,
          );
        } else {
          await YesBankCustomerDetail.validateUpdate(existingYesBankDetail.id, {
            ...yesBankDetailPayload,
            createdAt: DateTime.now(),
            meta: Object.assign({}, existingYesBankDetail.meta || {}, cardName ? { cardName } : {}),
          });
          await ReferEarnService.handleJourneyStarted(
            existingCustomer.id,
            NovioLenderEnum.YES,
            existingYesBankDetail.id,
          );
        }

        await CreditCardLeadService.updateLeadTrackingMeta('yesbank', existingCustomer.id, {
          cardName,
          leadDate,
          advisorCode,
          assignedAdvisor,
          organizationCode,
          organizationName,
          currentRelationshipManagerName,
          regionalSalesManagerName,
          channelName,
          submitDate,
          cardIssuedDate,
        });

        if (!creditCardVariant) {
          await RecommendationService.updateYesNovioVariantFromStoredRecommendation(existingCustomer.id);
        }

        if (customer) {
          await Promise.all([
            YesBankCustomerService.sendYesEligibleEvent({
              deeplinkType:
                customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
              yesEligible: isEligibleForYesNovio,
              sbmEligible: isEligibleForSbmNovio,
              status: isEligibleForYesNovio,
              customerId: customer.id,
            }),
            YesBankCustomerService.sendSbmEligibleEvent({
              deeplinkType:
                customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
              yesEligible: isEligibleForYesNovio,
              sbmEligible: isEligibleForSbmNovio,
              status: isEligibleForYesNovio,
              customerId: customer.id,
            }),
          ]);
        }

        return {
          success: true,
          error: false,
          customerCode: existingCustomer.code,
        };
      }

      const customerByPan = pan ? await Customer.query().where({ pan }).first() : null;

      if (customerByPan) {
        const meta = Object.assign({}, customerByPan.meta, { isEligibleForSbmNovio, isEligibleForYesNovio });

        await Customer.validateUpdate(customerByPan.id, {
          ...customerDataPayload,
          meta,
        });

        const existingYesBankDetail = await YesBankCustomerDetail.findOneBy({ customerId: customerByPan.id });
        const yesBankDetailPayload = {
          credilioLeadId,
          mobile,
          productCode,
          status,
          ...(status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
          ...subStatus,
          termsAndCondition: true,
          termsAndConditionDate: DateTime.now(),
          source,
          gclId: gclId ?? '',
          ...(creditCardVariant ? { creditCardVariant } : {}),
        };

        if (!existingYesBankDetail) {
          const yesBankCustomerDetail = await YesBankCustomerDetail.validateCreate({
            ...yesBankDetailPayload,
            customerId: customerByPan.id,
            meta: cardName ? { cardName } : {},
          });
          await Promise.all([
            YesBankCustomerService.sendYesEligibleEvent({
              status: isEligibleForYesNovio,
              customerId: customerByPan.id,
              deeplinkType:
                customerByPan?.meta?.lenderDeeplink?.onboardingAssignment ||
                OnboardingLenderDeeplinkAssignmentEnum.NONE,
              yesEligible: isEligibleForYesNovio,
              sbmEligible: isEligibleForSbmNovio,
            }),
            YesBankCustomerService.sendSbmEligibleEvent({
              status: isEligibleForSbmNovio,
              customerId: customerByPan.id,
              deeplinkType:
                customerByPan?.meta?.lenderDeeplink?.onboardingAssignment ||
                OnboardingLenderDeeplinkAssignmentEnum.NONE,
              yesEligible: isEligibleForYesNovio,
              sbmEligible: isEligibleForSbmNovio,
            }),
            ReferEarnService.handleJourneyStarted(customerByPan.id, NovioLenderEnum.YES, yesBankCustomerDetail.id),
          ]);
        } else {
          await YesBankCustomerDetail.validateUpdate(existingYesBankDetail.id, {
            ...yesBankDetailPayload,
            createdAt: DateTime.now(),
            meta: Object.assign({}, existingYesBankDetail.meta || {}, cardName ? { cardName } : {}),
          });
          await ReferEarnService.handleJourneyStarted(customerByPan.id, NovioLenderEnum.YES, existingYesBankDetail.id);
        }

        await CreditCardLeadService.updateLeadTrackingMeta('yesbank', customerByPan.id, {
          cardName,
          leadDate,
          advisorCode,
          assignedAdvisor,
          organizationCode,
          organizationName,
          currentRelationshipManagerName,
          regionalSalesManagerName,
          channelName,
          submitDate,
          cardIssuedDate,
        });

        if (!creditCardVariant) {
          await RecommendationService.updateYesNovioVariantFromStoredRecommendation(customerByPan.id);
        }

        return {
          success: true,
          error: false,
          customerCode: customerByPan.code,
        };
      }

      const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile);

      const customer = await Customer.validateCreate({
        ...customerDataPayload,
        pan,
        status: CustomerStatusEnum.APPROVED,
        registrationStartDate: DateTime.now(),
        code: unregisteredCustomer?.code,
        meta: {
          customerType: CustomerType.M1P1,
          webDeviceId: randomUUID(),
          isEligibleForSbmNovio,
          isEligibleForYesNovio,
        },
        showSbm: true,
        showYesBank: true,
      });

      Event.emit('clevertap:registration_completed', {
        customerId: customer.id,
      });

      Event.emit('singular:registration_completed', {
        customerId: customer.id,
      });

      Event.emit('mixpanel:registration_completed', {
        customerId: customer.id,
      });

      await Mobile.validateCreate({
        customerId: customer.id,
        mobile,
      });
      const yesBankCustomerDetail = await YesBankCustomerDetail.validateCreate({
        credilioLeadId,
        customerId: customer.id,
        mobile,
        productCode,
        status,
        ...(status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
        ...subStatus,
        termsAndCondition: true,
        termsAndConditionDate: DateTime.now(),
        source,
        ...(creditCardVariant ? { creditCardVariant } : {}),
        meta: cardName ? { cardName } : {},
      });

      await CreditCardLeadService.updateLeadTrackingMeta('yesbank', customer.id, {
        cardName,
        leadDate,
        advisorCode,
        assignedAdvisor,
        organizationCode,
        organizationName,
        currentRelationshipManagerName,
        regionalSalesManagerName,
        channelName,
        submitDate,
        cardIssuedDate,
      });

      if (!creditCardVariant) {
        await RecommendationService.updateYesNovioVariantFromStoredRecommendation(customer.id);
      }

      await Promise.all([
        YesBankCustomerService.sendYesEligibleEvent({
          status: isEligibleForYesNovio,
          customerId: customer.id,
          deeplinkType:
            customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
          yesEligible: isEligibleForYesNovio,
          sbmEligible: isEligibleForSbmNovio,
        }),
        YesBankCustomerService.sendSbmEligibleEvent({
          status: isEligibleForSbmNovio,
          customerId: customer.id,
          deeplinkType:
            customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
          yesEligible: isEligibleForYesNovio,
          sbmEligible: isEligibleForSbmNovio,
        }),
        ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.YES, yesBankCustomerDetail.id),
      ]);

      await UnregisteredCustomer.deleteBy({ mobile });

      await CustomerTimeline.validateCreate({
        customerId: customer.id,
        status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
        meta: {
          source: CustomerCreditCardSourceEnum.CREDILIO_PRO,
        },
      });

      return {
        success: true,
        error: false,
        customerCode: customer.code,
      };
    } catch (error) {
      return {
        success: false,
        error: true,
        message: error.messages,
      };
    }
  }

  public async updateCustomerDetails({
    credilioLeadId,
    mobile,
    applicationReferenceNumber,
    isCardIssued,
    cardIssuedDate,
    status,
    subStatus,
    techStatus,
    lenderName,
    cardName,
    leadDate,
    advisorCode,
    assignedAdvisor,
    organizationCode,
    organizationName,
    currentRelationshipManagerName,
    regionalSalesManagerName,
    channelName,
    submitDate,
  }: {
    credilioLeadId: number;
    mobile: number;
    applicationReferenceNumber: number;
    isCardIssued: boolean;
    cardIssuedDate: DateTime | string;
    status: YesCustomerStatusEnum;
    subStatus: YesBankCreditCardSubStatusEnum;
    techStatus?: string;
    lenderName: LenderEnum;
    cardName: string;
    leadDate?: string;
    advisorCode?: string;
    assignedAdvisor?: string;
    organizationCode?: string;
    organizationName?: string;
    currentRelationshipManagerName?: string;
    regionalSalesManagerName?: string;
    channelName?: string;
    submitDate?: string;
  }): Promise<StatusResponseType> {
    try {
      const mobileDetails = await Mobile.findOneBy({ mobile });
      if (!mobileDetails) {
        throw new UnProcessableException('User mobile not found');
      }

      await mobileDetails.load('customer');
      if (!mobileDetails.customer) {
        throw new UnProcessableException('User not found');
      }

      const yesLeadDetails = await YesBankCustomerDetail.findOneBy({ mobile: mobile });

      if (!yesLeadDetails) {
        throw new UnProcessableException('Yes bank details not found');
      }

      let applicationSubStatus = {};
      if (status === YesCustomerStatusEnum.CARD_ISSUED) {
        applicationSubStatus = { subStatus: null };
      } else if (this.canUpdateYesBankSubStatus(subStatus)) {
        applicationSubStatus = { subStatus };
      }

      const yesBankDetailMeta = Object.assign({}, yesLeadDetails.meta || {}, cardName ? { cardName } : {});

      await YesBankCustomerDetail.validateUpdate(yesLeadDetails.id, {
        credilioLeadId,
        applicationReferenceNumber,
        isCardIssued,
        status,
        ...(status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
        ...(status === YesCustomerStatusEnum.CARD_ISSUED ? { cardIssuedDate: cardIssuedDate as DateTime } : {}),
        ...applicationSubStatus,
        meta: yesBankDetailMeta,
      });

      if (isCardIssued) {
        await NovioUpiService.sendUpiCustomerDetailsToKafka({
          novioCode: mobileDetails.customer?.code,
          cardSummary: {
            yesBankStatus: 'CARD_ISSUED',
          },
        });
      }

      if (status === YesCustomerStatusEnum.CARD_ISSUED) {
        await ReferEarnService.onCardIssued({
          refereeId: mobileDetails.customerId,
          lender: LenderEnum.YES_NOVIO,
          lenderLeadId: yesLeadDetails.id,
        });

        Event.emit('clevertap:referee_success', {
          customerId: mobileDetails.customerId,
          step: CleverTapEventEnum.REFEREE_SUCCESS,
        });

        Event.emit('mixpanel:referee_success', {
          customerId: mobileDetails.customerId,
          step: MixPanelEventsEnum.REFEREE_SUCCESS,
        });
      }

      if (techStatus && subStatus) {
        Event.emit('clevertap:yes-novio-application-status', {
          step: CleverTapEventEnum.YES_NOVIO_APPLICATION_STATUS,
          customerId: mobileDetails.customerId,
          techStatus,
          subStatus,
          lenderName,
          cardName,
        });

        Event.emit('mixpanel:yes-novio-application-status', {
          step: MixPanelEventsEnum.YES_NOVIO_APPLICATION_STATUS,
          customerId: mobileDetails.customerId,
          techStatus,
          subStatus,
          lenderName,
          cardName,
        });
      }

      const meta = mobileDetails.customer?.meta;
      if (![YesCustomerStatusEnum.REJECTED, YesCustomerStatusEnum.LEAD_EXPIRED].includes(status) && meta) {
        await Customer.updateOneBy(
          { id: mobileDetails.customer.id },
          {
            meta: Object.assign({}, meta, { isEligibleForYesNovio: true }),
          },
        );
      }
      if (status === YesCustomerStatusEnum.REJECTED && meta) {
        await Customer.updateOneBy(
          { id: mobileDetails.customer.id },
          {
            meta: Object.assign({}, meta, { isEligibleForYesNovio: false }),
          },
        );
        await YesBankCustomerService.sendYesEligibleEvent({
          status: false,
          customerId: mobileDetails.customer.id,
          deeplinkType:
            mobileDetails.customer.meta?.lenderDeeplink?.onboardingAssignment ||
            OnboardingLenderDeeplinkAssignmentEnum.NONE,
          yesEligible: false,
        });
      }

      let formattedCardIssuedDate: string | undefined;
      if (cardIssuedDate) {
        formattedCardIssuedDate =
          typeof cardIssuedDate === 'string' ? cardIssuedDate : cardIssuedDate.toISO() || undefined;
      }

      await CreditCardLeadService.updateLeadTrackingMeta('yesbank', mobileDetails.customerId, {
        cardIssuedDate: formattedCardIssuedDate,
        leadDate,
        advisorCode,
        assignedAdvisor,
        organizationCode,
        organizationName,
        currentRelationshipManagerName,
        regionalSalesManagerName,
        channelName,
        submitDate,
      });

      return {
        success: true,
        error: false,
      };
    } catch (error) {
      return {
        success: false,
        error: true,
        message: error.messages,
      };
    }
  }

  public canUpdateYesBankSubStatus(subStatus?: YesBankCreditCardSubStatusEnum): boolean {
    return !!(subStatus && Object.values(YesBankCreditCardSubStatusEnum).includes(subStatus));
  }

  private getConsentAndActivationStatusByCardType(
    yesBankCustomerDetail: YesBankCustomerDetail | null,
    cardType?: YesBankCardTypeEnum,
  ): { isConsentVerified: boolean; isCardActivated: boolean | undefined } {
    if (!yesBankCustomerDetail) {
      return {
        isConsentVerified: false,
        isCardActivated: undefined,
      };
    }

    const normalizedCardType =
      this.normalizeCardType(cardType) || this.getCardTypeByCreditCardVariant(yesBankCustomerDetail.creditCardVariant);

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD) {
      return {
        isConsentVerified: yesBankCustomerDetail.isConsentVerified,
        isCardActivated: yesBankCustomerDetail.isCardActivated,
      };
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return {
        isConsentVerified: yesBankCustomerDetail.isRupayCardConsentVerified,
        isCardActivated: yesBankCustomerDetail.isRupayCardActivated,
      };
    }

    return {
      isConsentVerified: yesBankCustomerDetail.isConsentVerified,
      isCardActivated: yesBankCustomerDetail.isCardActivated,
    };
  }

  private getApplicationReferenceByCardType(
    yesBankCustomerDetail: YesBankCustomerDetail,
    cardType?: YesBankCardTypeEnum,
  ): number {
    const normalizedCardType =
      this.normalizeCardType(cardType) ||
      this.getCardTypeByCreditCardVariant(yesBankCustomerDetail.creditCardVariant) ||
      undefined;

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD) {
      return yesBankCustomerDetail.applicationReferenceNumber;
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return (
        yesBankCustomerDetail.rupayCardApplicationReferenceNumber || yesBankCustomerDetail.applicationReferenceNumber
      );
    }

    return yesBankCustomerDetail.applicationReferenceNumber;
  }

  private getProductCodeByCardType(
    yesBankCustomerDetail: YesBankCustomerDetail,
    cardType?: YesBankCardTypeEnum,
  ): string {
    if (cardType === YesBankCardTypeEnum.ACE_CARD) {
      return Env.get('YES_BANK_PRODUCT_CODE');
    }

    const normalizedCardType =
      this.normalizeCardType(cardType) ||
      this.getCardTypeByCreditCardVariant(yesBankCustomerDetail.creditCardVariant) ||
      undefined;

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD) {
      return Env.get('YES_BANK_MASTERCARD_PRODUCT_CODE');
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return Env.get('YES_BANK_RUPAY_CARD_PRODUCT_CODE');
    }

    return Env.get('YES_BANK_PRODUCT_CODE');
  }

  private getCardTypeByCreditCardVariant(creditCardVariant?: SecuredCreditCardVariantEnum): YesBankCardTypeEnum | null {
    if (!creditCardVariant || creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE) {
      return YesBankCardTypeEnum.ACE_CARD;
    }
    return null;
  }

  private normalizeCardType(cardType?: YesBankCardTypeEnum): YesBankCardTypeEnum | undefined {
    return cardType;
  }
}

export default new YesBankSimBindingService();
