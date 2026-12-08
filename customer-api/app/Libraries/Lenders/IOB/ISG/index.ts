import LoginService, { LoginResponseDataType } from './Login';
import CardSetupService, { CardSetupRequestDataType } from './CardSetup';
import DedupeService, { DedupeRequestDataType, DedupeResponseDataType } from './Dedupe';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { CustomerTypeEnum, IobApiStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import Utils from 'App/Utils/Utils';
import IobService from 'App/Libraries/Lenders/IOB/CoreBanking';
import { AddressType } from 'Contracts/types/Iob';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { IobApiStepToMonitoringCodeMap } from '../contracts/constant';
import IobHelper from '../IobHelper';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { DateTime } from 'luxon';
import ReferEarnService from 'App/Services/ReferEarnService';
import { LenderEnum } from 'Contracts/enums/Lender';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import OliveUpiService from 'App/Services/OliveUpiService';
import NovioUpiService from 'App/Services/Upi/NovioUpiService';
// import SpendVoucherService from 'App/Services/SpendVoucherService';

// const iobDefaultFdAmount = 2500;

const ISG_DEDUPE_ERROR_CODE_MESSAGE_MAP: Record<string, string> = {
  TERR00001: 'Technical error or invalid request',
  GMCCTE00001: 'Invalid or expied token',
  GMCCNF00001: 'No data found',
};

class IsgService {
  public async login({
    customerId,
    iobCustomerDetailId,
  }: {
    customerId: number;
    iobCustomerDetailId: number;
  }): Promise<LoginResponseDataType> {
    let loginResponseData: LoginResponseDataType | undefined;
    let responseTime;

    try {
      const loginService = new LoginService();
      const loginResponse = await loginService.call({}, { customerId, iobCustomerDetailId });

      await IobRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        request: {},
        ...loginResponse,
        step: IobApiStepEnum.ISG_LOGIN,
      });

      loginResponseData = loginResponse?.response as LoginResponseDataType | undefined;
      responseTime = loginResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId,
        iobCustomerDetailId,
        step: IobApiStepEnum.ISG_LOGIN,
        request: {},
        error,
      });
    }

    const isSuccessResponse = loginResponseData?.result?.toLowerCase() === 's' && loginResponseData?.tokenId;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.ISG_LOGIN],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response: loginResponseData,
    });

    if (!isSuccessResponse) {
      throw new Error('Login API failed');
    }

    return loginResponseData as LoginResponseDataType;
  }

  public async checkDedupe(customer: Customer, iobCustomerDetail: IobCustomerDetail): Promise<{ isRejected: boolean }> {
    const loginResponse = await this.login({ customerId: customer.id, iobCustomerDetailId: iobCustomerDetail.id });

    let isRejected = false;

    const dedupeRequestData: DedupeRequestDataType = {
      customerId: iobCustomerDetail.meta?.dedupeCustomerId as string,
      tokenId: loginResponse.tokenId as string,
    };

    let response: Partial<DedupeResponseDataType> | undefined;
    let responseTime;

    try {
      const dedupeService = new DedupeService();
      const dedupeResponse = await dedupeService.call(dedupeRequestData, {
        customerId: customer.id,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: customer.id,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: dedupeRequestData,
        ...dedupeResponse,
        step: IobApiStepEnum.ISG_DEDUPE,
      });

      response = dedupeResponse?.response;
      responseTime = dedupeResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: customer.id,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.ISG_DEDUPE,
        request: dedupeRequestData,
        error,
      });
    }

    const isCardHolder = response?.result?.toLowerCase() === 's';
    const isNotCardHolder = response?.result?.toLowerCase() === 'f';
    const apiError = ['TERR00001', 'GMCCTE00001'].includes(response?.errCode?.toUpperCase() as string);

    const isSuccessResponse = (isCardHolder || isNotCardHolder) && !apiError;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.ISG_DEDUPE],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.ISG_DEDUPE);

    const failedReason =
      response?.msg?.[0]?.respDesc ||
      (response?.errCode ? ISG_DEDUPE_ERROR_CODE_MESSAGE_MAP[response.errCode] || response.errCode : '') ||
      'Unknown reason';

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: isCardHolder ? CustomerScreenEnum.IOB_REJECTION_SCREEN : CustomerScreenEnum.IOB_PAN_SCREEN,
      failedReason: isSuccessResponse ? '' : failedReason,
      retryCount,
      customerType: iobCustomerDetail.customerType || '',
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_ISG_DEDUPE_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_ISG_DEDUPE_API,
      eventData,
    });

    if (isCardHolder) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          rejectedDate: DateTime.now(),
        },
        {
          status: IobStatusEnum.APPLICATION_REJECTED,
          subStatus: IobSubStatusEnum.ETCC_CUSTOMER,
        },
      );

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { rejectedDate: DateTime.now() });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_AML_REJECT,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }

      isRejected = true;
    }

    if (!isSuccessResponse) {
      throw new Error('ISG Dedupe API failed');
    }

    return { isRejected };
  }

  public async setupCard(iobCustomerDetail: IobCustomerDetail, customer: Customer): Promise<void> {
    const loginResponse = await this.login({
      customerId: iobCustomerDetail.customerId,
      iobCustomerDetailId: iobCustomerDetail.id,
    });

    const communicationAddress = iobCustomerDetail.communicationAddress as AddressType;
    const fdAmount = iobCustomerDetail.meta?.fdAmount;
    if (!fdAmount) {
      throw new Error('FD Amount is required for card setup');
    }

    let aadhaarNumber;
    if (iobCustomerDetail.customerType === CustomerTypeEnum.NTB) {
      const { aadhaar } = await IobService.handleAadhaarVaultRetrieve({
        iobCustomerDetail,
        aadhaarReferenceNumber: iobCustomerDetail.meta?.aadhaarReferenceNumber,
        referenceType: 'R',
        screen: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
        lastApiCalled: IobApiStepEnum.LIEN_MARK,
        nextApiToCall: IobApiStepEnum.ISG_CARD_SETUP,
      });

      aadhaarNumber = aadhaar;
    } else {
      const iobRequestResponseLog = await IobRequestResponseLog.query()
        .where({
          customerId: iobCustomerDetail.customerId,
          step: IobApiStepEnum.INQUIRE_CIF,
        })
        .orderBy('createdAt', 'desc')
        .first();

      aadhaarNumber = iobRequestResponseLog?.response?.aadhaarNo as string;
    }

    if (!aadhaarNumber) {
      throw new Error('Failed to retrieve Aadhaar details, cannot proceed with card setup');
    }

    const sanctioneLim = Utils.isProduction() ? String(fdAmount * 0.9) : '10000';

    const applicationNo = `IOC${iobCustomerDetail.birthDate?.toFormat('ddMMyyyy') || ''}${Utils.numberNanoId(6)}`;

    let cardType = '65308814';
    let cardSubType = 'X';

    if (fdAmount >= 25_000) {
      cardType = '65309751';
      cardSubType = 'U';
    }

    let sourcePF = 'V';

    if (fdAmount >= 10_000) {
      sourcePF = 'P';
    }

    const cardSetupRequestData: CardSetupRequestDataType = {
      tokenId: loginResponse.tokenId as string,
      applicationNo,
      fatherName: iobCustomerDetail.fatherName || '',
      sanctionedLim: sanctioneLim,
      solId: '0109',
      gender: iobCustomerDetail.gender === 'MALE' ? 'M' : 'F',
      custAccountNo: iobCustomerDetail.meta?.depositAccountOpeningNo || '',
      nameOnCard: iobCustomerDetail.nameOnCard,
      custId: iobCustomerDetail.meta?.cifCustomerId || '',
      amtToPay: '1',
      pan: iobCustomerDetail.pan,
      email: iobCustomerDetail.email,
      residenceAddressLine1: communicationAddress?.addressLine1 || '',
      residenceAddressLine2: communicationAddress?.addressLine2 || '',
      residenceCity: communicationAddress?.city || '',
      residenceState: communicationAddress?.state?.slice(0, 20) || '',
      residenceCountry: 'INDIA',
      residencePincode: communicationAddress?.pincode || '',
      aadhaarNo: aadhaarNumber,
      motherMaidenName: iobCustomerDetail.motherName || '',
      cardSubType,
      cardType,
      custName: iobCustomerDetail.fullName,
      billingDate: '20',
      dob: iobCustomerDetail.birthDate ? iobCustomerDetail.birthDate.toFormat('dd/MM/yyyy') : '',
      freeText: iobCustomerDetail.nomineeFullName || '',
      custType: 'F',
      preApproved: 'Y',
      billingAddress: 'R',
      maritalStatus: iobCustomerDetail.maritalStatus === 'MARRIED' ? 'M' : 'S',
      contactNo: String(iobCustomerDetail.mobile),
      journeyFlag: 'W',
      source: 'Credilio',
      nameOfOrg: 'Credilio',
      sourcePF,
    };

    let response;
    let responseTime;

    try {
      const cardSetupService = new CardSetupService();
      const cardSetupResponse = await cardSetupService.call(cardSetupRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: cardSetupRequestData,
        ...cardSetupResponse,
        step: IobApiStepEnum.ISG_CARD_SETUP,
      });

      response = cardSetupResponse?.response;
      responseTime = cardSetupResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.ISG_CARD_SETUP,
        request: cardSetupRequestData,
        error,
      });
    }

    const isSuccessResponse =
      response?.result?.toLowerCase() === 's' && response?.msg?.[0]?.respCode?.toLowerCase() === 'suc001';

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.ISG_CARD_SETUP],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.ISG_CARD_SETUP);

    if (!isSuccessResponse) {
      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
        failedReason: response?.msg?.[0]?.respDesc || 'Card setup API failed',
        retryCount,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_ISG_CARD_SETUP_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_ISG_CARD_SETUP_API,
        eventData,
      });

      throw new Error('Card setup API failed');
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta: Object.assign(iobCustomerDetail.meta || {}, {
          isgCardCreationAccountNo: response?.accId,
          maskedCardNumber: response?.cardNumber,
        }),
        cardIssued: true,
        cardIssuedDate: DateTime.now(),
        cardCreationAccountNo: response?.accId,
      },
      {
        status: IobStatusEnum.CARD_ISSUED,
        subStatus: null,
      },
    );

    try {
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        cardIssued: true,
        cardIssuedDate: DateTime.now(),
      });
      await NovioUpiService.sendUpiCustomerDetailsToKafka({
        novioCode: customer.code,
        cardSummary: {
          iobStatus: 'CARD_ISSUED',
        },
      });

      await OliveUpiService.enableCustomerUpi(customer);
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_CARD_ISSUED,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: iobCustomerDetail.customerId },
      });
    }
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta || {}, {
          isgCardCreationAccountNo: response?.accId,
          maskedCardNumber: response?.cardNumber,
        }),
      ),
    });

    await ReferEarnService.onCardIssued({
      refereeId: iobCustomerDetail.customerId,
      lender: LenderEnum.IOB_NOVIO,
      lenderLeadId: iobCustomerDetail.id,
    });

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: 'success',
      screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_ISG_CARD_SETUP_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_ISG_CARD_SETUP_API,
      eventData,
    });

    IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_IOB_ACCOUNT_CREATION_SUCCESS,
      mixpanelEventName: MixPanelEventsEnum.MP_IOB_ACCOUNT_CREATION_SUCCESS,
      appsFlyEventName: AppsFlyerEventEnum.APF_IOB_ACCOUNT_CREATION_SUCCESS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        cardName: iobCustomerDetail.cardName,
        fdAmount: iobCustomerDetail.meta?.fdAmount,
        creditLimit: iobCustomerDetail.creditLimit,
      },
    });

    // Disabled spend voucher assignment for now, as per the latest requirements. Uncomment the following lines if spend voucher assignment is needed in the future.
    // await SpendVoucherService.assignSpendVoucherToCardIssuedCustomer({
    //   customerId: iobCustomerDetail.customerId,
    //   cardIssuedDate: DateTime.local(),
    //   fdAmount: iobCustomerDetail.meta?.fdAmount || iobDefaultFdAmount,
    // });
  }
}

export default new IsgService();
