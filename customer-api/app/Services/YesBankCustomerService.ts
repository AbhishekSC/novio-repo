import Env from '@ioc:Adonis/Core/Env';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import ActivateCreditCard, {
  ActivateCreditCardResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/ActivateCreditCard';
import {
  YesBankCreditCardStepEnum,
  ActionStrings,
  RedirectUrls,
} from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import CreditCardConsentRegistration from 'App/Libraries/Lenders/YBL/CreditCard/CreditCardConsentRegistration';
import FetchCreditCardControls, {
  FetchCreditCardControlsResponseDataTypes,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchCardControls';
import FetchCreditCardAccountDetails, {
  FetchCreditCardAccountDetailsResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardAccountDetails';
import FetchCreditCardDetails, {
  FetchCreditCardDetailsResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardDetails';
import FetchCreditCardTransactionsDetails, {
  FetchCreditCardTransactionsResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardTransactionDetails';
import FetchMaskedCreditCard, {
  FetchMaskedCreditCardResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchMaskCreditCard';
import FetchSetPinRefNumber, {
  FetchSetPinRefNumberResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchSetPinRefNumber';
import FetchShortCreditCardInfo, {
  FetchShortCreditCardInfoResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/FetchShortCreditCardInfo';
import GenerateCreditCardPin, {
  GenerateCreditCardPinResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/GenerateCreditCardPin';
import SetCreditCardControls, {
  SetCreditCardControlsResponseDataType,
} from 'App/Libraries/Lenders/YBL/CreditCard/SetCreditCardControls';
import YesBankCreditCardRequestResponseLog from 'App/Models/YesBankCreditCardRequestResponseLog';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import Mobile from 'App/Models/Mobile';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { SecuredCreditCardVariantEnum, YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';
import {
  CreditCardJourneyTypeEnum,
  CustomerEmploymentTypeEnum,
  CustomerEmploymentTypeEnumDisplayValueMapping,
  CustomerScreenEnum,
  NovioLenderEnum,
  PanValidationFlowEnum,
  PanVerificationSourceEnum,
} from 'Contracts/enums/Customer';
import _ from 'lodash';
import CustomerService from './CustomerService';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { YesBankAPIStatusCodeEnum, YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import { StatusResponseType } from 'Contracts/types/SimBinding';
import { DateTime } from 'luxon';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import YesBankTransactionCategoryMapping from 'App/Models/YesBankTransactionCategoryMapping';
import YesBankTransactionCategoryMappingService from './YesBankTransactionCategoryMappingService';
import CreditCardLeadService from './CreditCardLeadService';
import Customer from 'App/Models/Customer';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { OnboardingLenderDeeplinkAssignmentEnum, TargetEnum } from 'Contracts/enums/ScreenView';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import ReferEarnService from './ReferEarnService';
import OliveUpiService from './OliveUpiService';
import Utils from 'App/Utils/Utils';
import CustomerRegistrationService from './CustomerRegistrationService';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import CredilioApiService from 'App/Libraries/CredilioApi';
import RecommendationService from './RecommendationService';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

export type CreateYesBankLeadResponseType = {
  leadId?: number;
  status: YesCustomerStatusEnum;
  action: {
    url?: string | null;
    target?: string;
    screen?: string;
  };
};

export type CreditCardControls = {
  lastFourDigits: number;
  mode2Fa: string;
  value2Fa: string;
  posRestrictFlg: number;
  posDomSingleTxnLimit: number;
  posIntlSingleTxn: number;
  atmRestrictFlg: number;
  atmDomSingleTxnLimit: number;
  atmIntlSingleTxnLimit: number;
  ecomRestrictFlg: number;
  ecomDomSingleTxnLimit: number;
  ecomIntlSingleTxnLimit: number;
  contactlessRestrictFlg: number;
  contactlessDomSingleTxnLimit: number;
  contactlessIntlSingleTxnLimit: number;
  partnerReferenceNumber: string;
  dpRestrictInd: number;
  dpSinglSpendLmt: number | null;
};

export type CustomerAccountDetails = {
  accountKey: string;
  customerId: string;
  consentId: string;
};

export type CustomerDetailsType = {
  isPanVerified: boolean;
  prefill: Partial<{
    fullName: string;
    pan: string;
    birthDate: string | null;
  }>;
  masterData: {
    employmentType: Record<string, string>[];
  };
};

class YesBankCustomerService {
  public async CCConsentRegistration(
    yesBankCustomerId: number,
    request: {
      mobileNumber: number;
      userVerificationToken: string;
      applicationReferenceNumber: number;
      partnerReferenceNumber: string;
      productCode: string;
    },
    authUser: Mobile,
    cardType?: YesBankCardTypeEnum,
  ): Promise<StatusResponseType> {
    const { customerId } = authUser;

    try {
      const ccConsentRegistration = new CreditCardConsentRegistration();
      const result = await ccConsentRegistration.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      const yesBankCustomerDetail = await YesBankCustomerDetail.find(yesBankCustomerId);
      if (!yesBankCustomerDetail) {
        throw new UnProcessableException('Yes Bank customer details not found');
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_CONSENT_REGISTRATION,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCustomerDetail.validateUpdate(
        yesBankCustomerId,
        this.getVariantConsentUpdatePayload(
          yesBankCustomerDetail,
          {
            consentId: result?.response?.consentId,
            customerKey: result?.response?.customerKey,
            accountKey: result?.response?.accountKey,
            consentDate: DateTime.local(),
            isConsentVerified: true,
          },
          cardType,
        ),
      );

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.CUSTOMER_REGISTRATION,
        request,
        ...result,
      });

      return {
        success: true,
        error: false,
        message: 'Consent updated',
        action: { screen: CustomerScreenEnum.CARD_MANAGEMENT_SCREEN },
      };
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_CONSENT_REGISTRATION, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.CUSTOMER_REGISTRATION, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchMaskCreditCardNumber(
    authUserMobile: Mobile,
    userVerificationToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<
    FetchMaskedCreditCardResponseDataType & { cardType: YesBankCardTypeEnum; cardName: string; cardLogo: string }
  > {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      partnerReferenceNumber,
    };

    try {
      const fetchMaskedCreditCard = new FetchMaskedCreditCard();
      const result = await fetchMaskedCreditCard.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_MASK_CC_NUMBER,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_MASKED_CC,
        request,
        ...result,
      });

      const fetchMaskedCreditCardResponse = result.response as FetchMaskedCreditCardResponseDataType;

      return {
        ...fetchMaskedCreditCardResponse,
        cardType: this.normalizeCardType(cardType),
        cardName: yesBankCustomerDetails.meta?.cardName ?? this.getCardNameByCardType(cardType),
        cardLogo: this.getCardLogoByCardType(cardType),
      };
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_MASK_CC_NUMBER, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.FETCH_MASKED_CC, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchCreditCardAccountDetails(
    authUserMobile: Mobile,
    userVerificationToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<FetchCreditCardAccountDetailsResponseDataType> {
    const { customerId, mobile } = authUserMobile;
    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);

    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      partnerReferenceNumber,
    };

    try {
      const fetchCreditCardAccountDetails = new FetchCreditCardAccountDetails();
      const result = await fetchCreditCardAccountDetails.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_CC_ACCOUNT_DETAILS,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_ACCOUNT_DETAILS,
        request,
        ...result,
      });

      return result.response as FetchCreditCardAccountDetailsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_CC_ACCOUNT_DETAILS, status: 'error', error });
      this.storeError({
        error,
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_ACCOUNT_DETAILS,
        request,
      });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchShortCreditCardInformation(
    authUserMobile: Mobile,
    lastFourDigits: number,
    userVerificationToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<FetchShortCreditCardInfoResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      partnerReferenceNumber,
    };

    try {
      const fetchCreditCardAccountDetails = new FetchShortCreditCardInfo();
      const result = await fetchCreditCardAccountDetails.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_SHORT_CC_INFO,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_INFORMATION,
        request,
        ...result,
      });

      return result.response as FetchShortCreditCardInfoResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_SHORT_CC_INFO, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_INFORMATION, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async activateCreditCard(
    authUserMobile: Mobile,
    {
      lastFourDigits,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    }: {
      lastFourDigits: number;
      userVerificationToken: string;
      partnerReferenceNumber: string;
      cardType?: YesBankCardTypeEnum;
    },
  ): Promise<ActivateCreditCardResponseDataType> {
    const { customerId, mobile } = authUserMobile;
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new UnProcessableException('User not found');
    }
    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }
    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      partnerReferenceNumber,
    };

    try {
      const activateCreditCard = new ActivateCreditCard();
      const result = await activateCreditCard.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_ACTIVATE_CC,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCustomerDetail.validateUpdate(yesBankCustomerDetails.id, {
        ...this.getVariantCardActivationPayload(
          yesBankCustomerDetails,
          {
            isCardActivated: true,
            cardActivationDate: DateTime.local(),
          },
          cardType,
        ),
      });

      await OliveUpiService.enableCustomerUpi(customer);

      const yesCardName = this.getCardNameByCardType(cardType);

      if (cardType === YesBankCardTypeEnum.MASTER_CARD) {
        Event.emit('clevertap:yes_banking_credit_card_activate_mastercard_success', {
          customerId,
          step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS,
          cardName: yesCardName,
        });

        Event.emit('mixpanel:yes_banking_credit_card_activate_mastercard_success', {
          customerId,
          step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS,
          cardName: yesCardName,
        });
      } else if (cardType === YesBankCardTypeEnum.RUPAY_CARD) {
        Event.emit('clevertap:yes_banking_credit_card_activate_rupay_success', {
          customerId,
          step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS,
          cardName: yesCardName,
        });

        Event.emit('mixpanel:yes_banking_credit_card_activate_rupay_success', {
          customerId,
          step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS,
          cardName: yesCardName,
        });
      } else {
        Event.emit('clevertap:yes_banking_credit_card_activate_virtual_success', {
          customerId,
          step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          cardName: yesCardName,
        });

        Event.emit('mixpanel:yes_banking_credit_card_activate_virtual_success', {
          customerId,
          step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          cardName: yesCardName,
        });
      }

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.ACTIVATE_CREDIT_CARD,
        request,
        ...result,
      });

      return result.response as ActivateCreditCardResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_ACTIVATE_CC, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.ACTIVATE_CREDIT_CARD, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchCreditCardTransactionDetails(
    authUserMobile: Mobile,
    {
      txnStartDate,
      txnEndDate,
      startSequenceNumber,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    }: {
      txnStartDate: string;
      txnEndDate: string;
      startSequenceNumber: number;
      userVerificationToken: string;
      partnerReferenceNumber: string;
      cardType?: YesBankCardTypeEnum;
    },
  ): Promise<FetchCreditCardTransactionsResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      txnStartDate,
      txnEndDate,
      startSequenceNumber,
      partnerReferenceNumber,
    };

    try {
      const fetchCreditCardTransactionsDetails = new FetchCreditCardTransactionsDetails();
      const result = await fetchCreditCardTransactionsDetails.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_CC_TRANSACTION_DETAILS,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_TRANSACTIONS,
        request,
        ...result,
      });

      return result.response as FetchCreditCardTransactionsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_CC_TRANSACTION_DETAILS, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_TRANSACTIONS, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchCreditCardControls(
    authUserMobile: Mobile,
    lastFourDigits: number,
    userVerificationToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<FetchCreditCardControlsResponseDataTypes> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      partnerReferenceNumber,
    };

    try {
      const fetchCreditCardControls = new FetchCreditCardControls();
      const result = await fetchCreditCardControls.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_CC_CONTROLS,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_CONTROLS,
        request,
        ...result,
      });

      return result.response as FetchCreditCardControlsResponseDataTypes;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_CC_CONTROLS, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.FETCH_CREDIT_CARD_CONTROLS, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchCreditCardDetails(
    authUserMobile: Mobile,

    {
      lastFourDigits,
      mode2Fa,
      value2Fa,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    }: {
      lastFourDigits: number;
      mode2Fa: string;
      value2Fa: string;
      userVerificationToken: string;
      partnerReferenceNumber: string;
      cardType?: YesBankCardTypeEnum;
    },
  ): Promise<FetchCreditCardDetailsResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      mode2Fa,
      value2Fa,
      partnerReferenceNumber,
    };

    try {
      const fetchCreditCardDetails = new FetchCreditCardDetails();
      const result = await fetchCreditCardDetails.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_CC_DETAILS,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_CERDIT_CARD_DETAILS,
        request,
        ...result,
      });

      return result.response as FetchCreditCardDetailsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_CC_DETAILS, status: 'error', error });
      this.storeError({ error, customerId, step: YesBankCreditCardStepEnum.FETCH_CERDIT_CARD_DETAILS, request });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async fetchSetPinRefNumber(
    authUserMobile: Mobile,
    lastFourDigits: number,
    userVerificationToken: string,
    partnerReferenceNumber: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<FetchSetPinRefNumberResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      partnerReferenceNumber,
    };

    try {
      const fetchSetPinRefNumber = new FetchSetPinRefNumber();
      const result = await fetchSetPinRefNumber.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_FETCH_SET_PIN_REF_NUMBER,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_SET_PIN_REFERENCE_NUMBER,
        request,
        ...result,
      });

      return result.response as FetchSetPinRefNumberResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_FETCH_SET_PIN_REF_NUMBER, status: 'error', error });
      this.storeError({
        error,
        customerId,
        step: YesBankCreditCardStepEnum.FETCH_SET_PIN_REFERENCE_NUMBER,
        request,
      });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async generateCreditCardPin(
    authUserMobile: Mobile,
    {
      lastFourDigits,
      mode2Fa,
      value2Fa,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    }: {
      lastFourDigits: number;
      mode2Fa: string;
      value2Fa: string;
      userVerificationToken: string;
      partnerReferenceNumber: string;
      cardType?: YesBankCardTypeEnum;
    },
  ): Promise<GenerateCreditCardPinResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);

    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      lastFourDigits,
      mode2Fa,
      value2Fa,
      partnerReferenceNumber,
    };

    try {
      const generateCreditCardPin = new GenerateCreditCardPin();
      const result = await generateCreditCardPin.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_GENERATE_CC_PIN,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.GENERATE_CREDIT_CARD_PIN,
        request,
        ...result,
      });

      return result.response as GenerateCreditCardPinResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_GENERATE_CC_PIN, status: 'error', error });
      this.storeError({
        error,
        customerId,
        step: YesBankCreditCardStepEnum.GENERATE_CREDIT_CARD_PIN,
        request,
      });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  public async setCreditCardControls(
    authUserMobile: Mobile,
    creditCardControls: CreditCardControls,
    userVerificationToken: string,
    cardType?: YesBankCardTypeEnum,
  ): Promise<SetCreditCardControlsResponseDataType> {
    const { customerId, mobile } = authUserMobile;

    const yesBankCustomerDetails = await this.getYesBankCustomerDetails(mobile);
    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Yes Bank customer details not found');
    }

    const { accountKey, consentId, customerKey } = this.getCardAccessCredentials(yesBankCustomerDetails, cardType);
    creditCardControls.dpSinglSpendLmt =
      creditCardControls?.dpSinglSpendLmt === 0 ? null : creditCardControls?.dpSinglSpendLmt;
    const request = {
      mobileNumber: mobile,
      userVerificationToken,
      consentId,
      customerKey,
      accountKey,
      ...creditCardControls,
    };

    try {
      const setCreditCardControls = new SetCreditCardControls();
      const result = await setCreditCardControls.call(request);

      if (result?.response?.status === YesBankAPIStatusCodeEnum.ERROR) {
        throw {
          errorResponse: result.response,
          requestRaw: result.requestRaw,
          responseTime: result.responseTime,
        };
      }

      MonitoringService.logMetric({
        code: MonitoringCode.YES_SET_CC_CONTROL,
        responseTime: result.responseTime,
        status: 'success',
      });

      await YesBankCreditCardRequestResponseLog.validateCreate({
        customerId,
        step: YesBankCreditCardStepEnum.SET_CREDIT_CARD_CONTROLS,
        request,
        ...result,
      });

      return result.response as SetCreditCardControlsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: MonitoringCode.YES_SET_CC_CONTROL, status: 'error', error });
      this.storeError({
        error,
        customerId,
        step: YesBankCreditCardStepEnum.SET_CREDIT_CARD_CONTROLS,
        request,
      });
      throw new UnProcessableException(error?.errorResponse || error);
    }
  }

  private async getYesBankCustomerDetails(mobile: number): Promise<YesBankCustomerDetail> {
    const yesBankCustomerDetails = await YesBankCustomerDetail.findOneBy({ mobile });

    if (!yesBankCustomerDetails) {
      throw new UnProcessableException('Customer not found');
    }
    return yesBankCustomerDetails;
  }

  private getCardAccessCredentials(
    yesBankCustomerDetail: YesBankCustomerDetail,
    cardType?: YesBankCardTypeEnum,
  ): {
    accountKey: string;
    customerKey: string;
    consentId: string;
  } {
    const normalizedCardType = this.normalizeCardType(cardType);

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD || normalizedCardType === YesBankCardTypeEnum.ACE_CARD) {
      return {
        accountKey: yesBankCustomerDetail.accountKey,
        customerKey: yesBankCustomerDetail.customerKey,
        consentId: yesBankCustomerDetail.consentId,
      };
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return {
        accountKey: yesBankCustomerDetail.rupayCardAccountKey,
        customerKey: yesBankCustomerDetail.rupayCardCustomerKey,
        consentId: yesBankCustomerDetail.rupayCardConsentId,
      };
    }

    return {
      accountKey: yesBankCustomerDetail.accountKey,
      customerKey: yesBankCustomerDetail.customerKey,
      consentId: yesBankCustomerDetail.consentId,
    };
  }

  private getVariantConsentUpdatePayload(
    yesBankCustomerDetail: YesBankCustomerDetail,
    {
      consentId,
      customerKey,
      accountKey,
      consentDate,
      isConsentVerified,
    }: {
      consentId?: string;
      customerKey?: string;
      accountKey?: string;
      consentDate: DateTime;
      isConsentVerified: boolean;
    },
    cardType?: YesBankCardTypeEnum,
  ): Partial<YesBankCustomerDetail> {
    const payload: Partial<YesBankCustomerDetail> = {};
    const normalizedCardType =
      this.normalizeCardType(cardType) || this.getCardTypeByCreditCardVariant(yesBankCustomerDetail.creditCardVariant);

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD || normalizedCardType === YesBankCardTypeEnum.ACE_CARD) {
      if (consentId) {
        payload.consentId = consentId;
      }
      if (customerKey) {
        payload.customerKey = customerKey;
      }
      if (accountKey) {
        payload.accountKey = accountKey;
      }
      payload.consentDate = consentDate;
      payload.isConsentVerified = isConsentVerified;
      return payload;
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      if (consentId) {
        payload.rupayCardConsentId = consentId;
      }
      if (customerKey) {
        payload.rupayCardCustomerKey = customerKey;
      }
      if (accountKey) {
        payload.rupayCardAccountKey = accountKey;
      }
      payload.rupayCardConsentDate = consentDate;
      payload.isRupayCardConsentVerified = isConsentVerified;
      return payload;
    }
    return payload;
  }

  private getVariantCardActivationPayload(
    yesBankCustomerDetail: YesBankCustomerDetail,
    {
      isCardActivated,
      cardActivationDate,
    }: {
      isCardActivated: boolean;
      cardActivationDate: DateTime;
    },
    cardType?: YesBankCardTypeEnum,
  ): Partial<YesBankCustomerDetail> {
    const payload: Partial<YesBankCustomerDetail> = {};
    const normalizedCardType =
      this.normalizeCardType(cardType) || this.getCardTypeByCreditCardVariant(yesBankCustomerDetail.creditCardVariant);

    if (normalizedCardType === YesBankCardTypeEnum.MASTER_CARD || normalizedCardType === YesBankCardTypeEnum.ACE_CARD) {
      payload.isCardActivated = isCardActivated;
      payload.cardActivationDate = cardActivationDate;
      return payload;
    }

    if (normalizedCardType === YesBankCardTypeEnum.RUPAY_CARD) {
      payload.isRupayCardActivated = isCardActivated;
      payload.rupayCardActivationDate = cardActivationDate;
      return payload;
    }

    if (yesBankCustomerDetail.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_DUAL) {
      payload.isCardActivated = isCardActivated;
      payload.isRupayCardActivated = isCardActivated;
      payload.cardActivationDate = cardActivationDate;
      payload.rupayCardActivationDate = cardActivationDate;
    }

    return payload;
  }

  private getCardTypeByCreditCardVariant(creditCardVariant?: SecuredCreditCardVariantEnum): YesBankCardTypeEnum | null {
    if (!creditCardVariant || creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE) {
      return YesBankCardTypeEnum.MASTER_CARD;
    }
    return null;
  }

  private normalizeCardType(cardType?: YesBankCardTypeEnum): YesBankCardTypeEnum {
    if (!cardType) {
      return YesBankCardTypeEnum.ACE_CARD;
    }
    return cardType;
  }

  private getCardNameByCardType(cardType?: YesBankCardTypeEnum): string {
    if (cardType === YesBankCardTypeEnum.RUPAY_CARD || cardType === YesBankCardTypeEnum.MASTER_CARD) {
      return 'YES BANK Dual novio Credit Card';
    }

    return 'YES Ace RuPay Credit Card';
  }

  private getCardLogoByCardType(cardType?: YesBankCardTypeEnum): string {
    if (cardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return 'https://cdn.novio.in/app/assets/images/RupayLogo.png';
    }
    if (cardType === YesBankCardTypeEnum.MASTER_CARD) {
      return 'https://cdn.novio.in/app/assets/images/masterCardLogo.png';
    }
    return 'https://cdn.novio.in/app/assets/images/RupayLogo.png';
  }

  private async storeError({
    error,
    customerId,
    step,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    customerId?: number;
    step: YesBankCreditCardStepEnum;
    request: object;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.response?.data?.message || error.message || error;

    await YesBankCreditCardRequestResponseLog.validateCreate({
      customerId,
      step,
      request,
      errorDetails: { message },
      responseTime: error.responseTime,
    });
  }

  public get partnerReferenceNumber(): string {
    return Env.get('YES_BANK_PARTNER_REFERENCE_NUMBER');
  }

  public async getYesBankBanners(
    authUser: Mobile,
  ): Promise<{ headerBanners: BannerResponseType[]; footerBanners: BannerResponseType[] }> {
    const { id: customerId } = await CustomerService.getCustomer({ mobile: authUser });

    let headerBanners: BannerResponseType[] = [];
    let footerBanners: BannerResponseType[] = [];
    if (customerId) {
      [headerBanners, footerBanners] = await Promise.all([
        OfferBannerService.getDynamicBanner({
          screen: CustomerScreenEnum.YES_BANK_LANDING,
          type: OfferBannerTypeEnum.HEADER,
          customerId,
        }),
        OfferBannerService.getDynamicBanner({
          screen: CustomerScreenEnum.YES_BANK_LANDING,
          type: OfferBannerTypeEnum.FOOTER,
          customerId,
        }),
      ]);
    }

    if (!headerBanners.length) {
      headerBanners = await OfferBannerService.getBanner({
        screen: CustomerScreenEnum.YES_BANK_LANDING,
        type: OfferBannerTypeEnum.HEADER,
      });
    }

    if (!footerBanners.length) {
      footerBanners = await OfferBannerService.getBanner({
        screen: CustomerScreenEnum.YES_BANK_LANDING,
        type: OfferBannerTypeEnum.FOOTER,
      });
    }

    return {
      headerBanners,
      footerBanners,
    };
  }

  public async getRedeemRewardUrl(action: string): Promise<{ redirectUrl: string }> {
    const actionToRedirectUrlMap: Record<ActionStrings, RedirectUrls> = {
      [ActionStrings.REDEEM]: RedirectUrls.REDEEM_REWARD,
      [ActionStrings.PAYNOW]: RedirectUrls.PAY_NOW,
    };

    const redirectUrl = actionToRedirectUrlMap[action as ActionStrings];
    if (!redirectUrl) {
      throw new Error(`Invalid action: ${action}`);
    }

    return { redirectUrl };
  }

  public async getCustomerAccountDetails(
    mobile: number,
    cardType: YesBankCardTypeEnum,
  ): Promise<CustomerAccountDetails> {
    const customerAccountDetails = await this.getYesBankCustomerDetails(mobile);

    return {
      consentId:
        cardType === YesBankCardTypeEnum.RUPAY_CARD
          ? customerAccountDetails.rupayCardConsentId
          : customerAccountDetails.consentId,
      accountKey:
        cardType === YesBankCardTypeEnum.RUPAY_CARD
          ? customerAccountDetails.rupayCardAccountKey
          : customerAccountDetails.accountKey,
      customerId:
        cardType === YesBankCardTypeEnum.RUPAY_CARD
          ? customerAccountDetails.rupayCardCustomerKey
          : customerAccountDetails.customerKey,
    };
  }

  public async transactionCategories(): Promise<YesBankTransactionCategoryMapping[]> {
    const transactionCategories = await YesBankTransactionCategoryMappingService.getTransactionCategories();

    if (!transactionCategories) {
      throw new UnProcessableException('Transaction mapping not found');
    }
    return transactionCategories;
  }

  public async createYesBankLead(
    authUser: Mobile,
    {
      termsAndCondition,
      netMonthlySalary,
      pincode,
      pan,
      employmentType,
      annualIncome,
      appVersion,
    }: {
      termsAndCondition: boolean;
      netMonthlySalary: number;
      pincode: number;
      pan: string;
      employmentType: CustomerEmploymentTypeEnum;
      annualIncome: number;
      appVersion?: string;
    },
  ): Promise<CreateYesBankLeadResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    const yesBankCustomerDetails = await YesBankCustomerDetail.findOneBy({
      mobile: customer.mobile.mobile,
      customerId: customer.id,
    });

    if (yesBankCustomerDetails && yesBankCustomerDetails.status !== YesCustomerStatusEnum.LEAD_EXPIRED) {
      return {
        leadId: yesBankCustomerDetails.credilioLeadId,
        status: yesBankCustomerDetails.status,
        action: {
          url: yesBankCustomerDetails.resumeLink,
          ...(yesBankCustomerDetails.resumeLink ? { target: OfferBannerTargetEnum.WEBVIEW } : {}),
        },
      };
    }

    if (!termsAndCondition) {
      throw new UnProcessableException('Please Accept terms and condition to continue!!!');
    }
    let meta = customer.meta;
    if (!customer.meta?.isEligibleForYesNovio) {
      meta = Object.assign({ isEligibleForYesNovio: true }, meta);
      await this.sendYesEligibleEvent({
        status: true,
        customerId: customer.id,
        deeplinkType:
          customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
        yesEligible: true,
        appliedForYesBank: true,
      });
    }

    const payload = {
      netMonthlySalary,
      pincode,
      pan,
      employmentType,
      isTermsAccepted: termsAndCondition,
      annualIncome,
      meta,
    };

    await Customer.validateUpdate(customer.id, payload);

    await customer.refresh();

    const response = await CreditCardLeadService.createYesBankLead(customer);
    const { data, success, message } = response;
    if (!success || !data) {
      throw new UnProcessableException(message || 'Something went wrong while creating Yes Bank lead.');
    }

    const customerLeadData = {
      customerId: customer.id,
      sourceType: data.sourceType,
      organizationName: data.organizationName ?? '',
      channelName: data.channelName ?? '',
      assignedAdvisor: data.assignedAdvisor ?? '',
    };

    Event.emit('clevertap:yes_bank_lead_source', {
      ...customerLeadData,
      step: CleverTapEventEnum.YES_BANK_LEAD_SOURCE,
    });

    Event.emit('mixpanel:yes_bank_lead_source', {
      ...customerLeadData,
      step: MixPanelEventsEnum.YES_BANK_LEAD_SOURCE,
    });

    const detailPayload = {
      mobile: customer.mobile.mobile,
      termsAndCondition: termsAndCondition,
      termsAndConditionDate: DateTime.now(),
      credilioLeadId: data.leadId,
      source: data.sourceType,
      productCode: ProductEnum.CREDIT_CARD,
      status: data.status,
      ...(data.status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
      subStatus: data.subStatus,
      resumeLink: data.redirectionUrl ?? null,
      meta: Object.assign(
        {},
        yesBankCustomerDetails?.meta || {},
        { submitDate: DateTime.now().toISO() },
        response.attributionSnapshot
          ? {
              leadAttributions: {
                ...response.attributionSnapshot,
                assignmentDate: response.attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
              },
            }
          : {},
        response.data?.cardName ? { cardName: response.data.cardName } : {},
      ),
    };

    if (!yesBankCustomerDetails) {
      const yesBankCustomerDetail = await YesBankCustomerDetail.validateCreate({
        ...detailPayload,
        customerId: customer.id,
      });
      await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.YES, yesBankCustomerDetail.id);
    } else {
      await YesBankCustomerDetail.validateUpdate(yesBankCustomerDetails.id, {
        ...detailPayload,
      });
      await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.YES, yesBankCustomerDetails.id);
    }

    await CreditCardLeadService.updateLeadTrackingMeta('yesbank', customer.id, data);

    await RecommendationService.updateYesNovioVariantFromStoredRecommendation(customer.id);

    Event.emit('clevertap:yes_journey_start', {
      customerId: customer.id,
      step: CleverTapEventEnum.YES_JOURNEY_START,
    });

    Event.emit('mixpanel:yes_journey_start', {
      customerId: customer.id,
      step: MixPanelEventsEnum.YES_JOURNEY_START,
    });

    const screen =
      data.status === YesCustomerStatusEnum.REJECTED
        ? { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD, target: TargetEnum.INAPP }
        : {};

    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION)) {
      screen.target = TargetEnum.BOTTOM_APP_BAR;
    }

    if (screen.screen) {
      const lenderDeeplink = Object.assign({}, customer.meta?.lenderDeeplink, {
        isReAssignedFromDeepLink: false,
        remark: `Yes Bank is ${data.status}. ${message}`,
      });

      const meta = Object.assign({}, customer.meta, {
        isEligibleForYesNovio: false,
        isEligibleForSbmNovio: true,
        showYesNovio: false,
        lenderDeeplink,
      });

      await Customer.validateUpdate(customer.id, {
        meta,
        showSbm: true,
        showYesBank: false,
        creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
        ...(customer?.sbmVersion ? {} : { sbmVersion: SbmVersionEnum.SMT }),
      });
      await this.sendYesEligibleEvent({
        status: false,
        customerId: customer.id,
        deeplinkType:
          customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
        yesEligible: false,
        appliedForYesBank: true,
      });
    }

    return {
      leadId: data.leadId,
      status: data.status,
      action: {
        url: data.redirectionUrl,
        ...(data.redirectionUrl ? { target: OfferBannerTargetEnum.WEBVIEW } : {}),
        ...screen,
      },
    };
  }

  public async sendYesEligibleEvent(data: {
    customerId: number;
    status: boolean;
    deeplinkType: string;
    yesEligible?: boolean;
    sbmEligible?: boolean;
    appliedForYesBank?: boolean;
  }): Promise<void> {
    Event.emit('clevertap:eligibility_status', {
      ...data,
      step: CleverTapEventEnum.YES_ELIGIBLE,
    });
    Event.emit('mixpanel:eligibility_status', {
      ...data,
      step: MixPanelEventsEnum.YES_ELIGIBLE,
    });
    Event.emit('singular:eligibility_status', {
      ...data,
      step: SingularEventEnum.YES_ELIGIBLE,
    });
  }

  public async sendSbmEligibleEvent(data: {
    customerId: number;
    status: boolean;
    deeplinkType: string;
    yesEligible?: boolean;
    sbmEligible?: boolean;
    appliedForYesBank?: boolean;
  }): Promise<void> {
    Event.emit('clevertap:eligibility_status', {
      ...data,
      step: CleverTapEventEnum.SBM_ELIGIBLE,
    });
    Event.emit('mixpanel:eligibility_status', {
      ...data,
      step: MixPanelEventsEnum.SBM_ELIGIBLE,
    });
    Event.emit('singular:eligibility_status', {
      ...data,
      step: SingularEventEnum.SBM_ELIGIBLE,
    });
  }

  public getResumeLinkByLeadId(credilioLeadId: number): string {
    const baseUrl = Env.get('CREDILIO_CUSTOMER_BASE_URL');
    return `${baseUrl}/v2/credit-card/resume-journey/?lid=${credilioLeadId}&target=WEBVIEW`;
  }

  public async getCustomerDetails(authUser: Mobile): Promise<CustomerDetailsType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    const masterData = { employmentType: CustomerEmploymentTypeEnumDisplayValueMapping };

    const isPanVerified = !!customer.panVerificationSource;
    if (isPanVerified) {
      return {
        isPanVerified: true,
        prefill: {
          pan: customer.pan,
        },
        masterData,
      };
    }

    return {
      isPanVerified: false,
      prefill: {
        pan: customer.pan,
        birthDate: customer.birthDate ? customer.birthDate.toFormat('yyyy-MM-dd') : null,
        fullName: customer.fullName,
      },
      masterData,
    };
  }

  public async createYesBankLeadV2(
    authUser: Mobile,
    {
      termsAndCondition,
      pan,
      fullName,
      birthDate,
      employmentType,
      netMonthlySalary,
      annualIncome,
      pincode,
    }: {
      termsAndCondition: boolean;
      pan: string;
      fullName?: string;
      birthDate?: string;
      employmentType: CustomerEmploymentTypeEnum;
      netMonthlySalary: number;
      annualIncome: number;
      pincode: number;
    },
  ): Promise<CreateYesBankLeadResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    if (!termsAndCondition) {
      throw new UnProcessableException('Please Accept terms and condition to continue!!!');
    }

    const yesBankCustomerDetails = await YesBankCustomerDetail.findOneBy({
      mobile: customer.mobile.mobile,
      customerId: customer.id,
    });

    if (yesBankCustomerDetails && yesBankCustomerDetails.status !== YesCustomerStatusEnum.LEAD_EXPIRED) {
      return {
        leadId: yesBankCustomerDetails.credilioLeadId,
        status: yesBankCustomerDetails.status,
        action: {
          url: yesBankCustomerDetails.resumeLink,
          ...(yesBankCustomerDetails.resumeLink ? { target: OfferBannerTargetEnum.WEBVIEW } : {}),
        },
      };
    }

    let panVerificationSource = customer.panVerificationSource;

    if (!panVerificationSource) {
      const errors: Record<string, string[]> = {};
      if (!birthDate) {
        errors.birthDate = ['Birth date is required'];
      }
      if (!fullName) {
        errors.fullName = ['Full name is required'];
      }

      if (Object.keys(errors).length > 0) {
        throw new ValidationException(false, errors);
      }
    }

    const pincodeDetailsResponse = await CredilioApiService.pincodeDetails({ customerId: customer.id }, [pincode]);
    if (!pincodeDetailsResponse.success) {
      throw new ValidationException(false, {
        pincode: ['Enter a valid Pincode'],
      });
    }

    if (!panVerificationSource && fullName && birthDate) {
      const panVerificationStatus = await CustomerRegistrationService.validatePanDetail({
        customer,
        data: {
          name: fullName,
          pan,
          dob: DateTime.fromFormat(birthDate, 'yyyy-MM-dd').toFormat('dd/MM/yyyy'),
        },
        ignoreSignzyFailure: false,
        trackEvents: true,
        source: PanValidationFlowEnum.YES_NOVIO,
      });

      if (!panVerificationStatus.isVerified) {
        throw new UnProcessableException('PAN verification failed. Please check the details and try again.');
      }

      panVerificationSource = PanVerificationSourceEnum.SIGNZY;
    }

    let meta = customer.meta;
    if (!customer.meta?.isEligibleForYesNovio) {
      meta = Object.assign({ isEligibleForYesNovio: true }, meta);
      await this.sendYesEligibleEvent({
        status: true,
        customerId: customer.id,
        deeplinkType:
          customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
        yesEligible: true,
        appliedForYesBank: true,
      });
    }

    const payload = {
      isTermsAccepted: termsAndCondition,
      pan,
      ...(fullName ? { fullName } : {}),
      ...(birthDate ? { birthDate: DateTime.fromFormat(birthDate, 'yyyy-MM-dd') } : {}),
      employmentType,
      netMonthlySalary,
      annualIncome,
      pincode,
      meta,
      panVerificationSource,
    };

    await Customer.validateUpdate(customer.id, payload);

    await customer.refresh();

    const response = await CreditCardLeadService.createYesBankLead(customer);
    const { data, success, message } = response;
    if (!success || !data) {
      throw new UnProcessableException(message || 'Something went wrong while creating Yes Bank lead.');
    }

    const detailPayload = {
      mobile: customer.mobile.mobile,
      termsAndCondition: termsAndCondition,
      termsAndConditionDate: DateTime.now(),
      credilioLeadId: data.leadId,
      source: data.sourceType,
      productCode: ProductEnum.CREDIT_CARD,
      status: data.status,
      ...(data.status === YesCustomerStatusEnum.REJECTED ? { rejectionDate: DateTime.now() } : {}),
      subStatus: data.subStatus,
      resumeLink: data.redirectionUrl ?? null,
      meta: Object.assign(
        {},
        yesBankCustomerDetails?.meta || {},
        { submitDate: DateTime.now().toISO() },
        response.attributionSnapshot
          ? {
              leadAttributions: {
                ...response.attributionSnapshot,
                assignmentDate: response.attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
              },
            }
          : {},
        response.data?.cardName ? { cardName: response.data.cardName } : {},
      ),
    };

    if (!yesBankCustomerDetails) {
      const yesBankCustomerDetail = await YesBankCustomerDetail.validateCreate({
        ...detailPayload,
        customerId: customer.id,
      });
      await ReferEarnService.handleJourneyStarted(customer.id, NovioLenderEnum.YES, yesBankCustomerDetail.id);
    } else {
      await YesBankCustomerDetail.validateUpdate(yesBankCustomerDetails.id, {
        ...detailPayload,
      });
    }

    await CreditCardLeadService.updateLeadTrackingMeta('yesbank', customer.id, data);

    await RecommendationService.updateYesNovioVariantFromStoredRecommendation(customer.id);

    Event.emit('clevertap:yes_journey_start', {
      customerId: customer.id,
      step: CleverTapEventEnum.YES_JOURNEY_START,
    });

    Event.emit('mixpanel:yes_journey_start', {
      customerId: customer.id,
      step: MixPanelEventsEnum.YES_JOURNEY_START,
    });

    const screen =
      data.status === YesCustomerStatusEnum.REJECTED
        ? { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD, target: TargetEnum.BOTTOM_APP_BAR }
        : {};
    if (screen.screen) {
      const lenderDeeplink = Object.assign({}, customer.meta?.lenderDeeplink, {
        isReAssignedFromDeepLink: false,
        remark: `Yes Bank is ${data.status}. ${message}`,
      });

      const meta = Object.assign({}, customer.meta, {
        isEligibleForYesNovio: false,
        isEligibleForSbmNovio: true,
        showYesNovio: false,
        lenderDeeplink,
      });

      await Customer.validateUpdate(customer.id, {
        meta,
        showSbm: true,
        showYesBank: false,
        creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
      });
      await this.sendYesEligibleEvent({
        status: false,
        customerId: customer.id,
        deeplinkType:
          customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
        yesEligible: false,
        appliedForYesBank: true,
      });
    }

    return {
      leadId: data.leadId,
      status: data.status,
      action: {
        url: data.redirectionUrl,
        ...(data.redirectionUrl ? { target: OfferBannerTargetEnum.WEBVIEW } : {}),
        ...screen,
      },
    };
  }

  public async storeRupayArn({
    credilioLeadId,
    arn,
  }: {
    credilioLeadId: number;
    arn: number;
  }): Promise<StatusResponseType> {
    try {
      const yesLeadDetails = await YesBankCustomerDetail.findOneBy({ credilioLeadId });

      if (!yesLeadDetails) {
        throw new UnProcessableException('Yes bank details not found');
      }

      await YesBankCustomerDetail.validateUpdate(yesLeadDetails.id, {
        rupayCardApplicationReferenceNumber: arn,
        isRupayCardIssued: true,
        rupayCardIssuedDate: DateTime.now(),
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
}

export default new YesBankCustomerService();
