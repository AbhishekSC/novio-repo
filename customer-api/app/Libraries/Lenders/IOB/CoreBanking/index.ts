import UnProcessableException from 'App/Exceptions/UnProcessableException';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import IobMasterService from 'App/Services/IobMasterService';
import Utils from 'App/Utils/Utils';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import {
  IOB_CUSTOMER_TYPE_CODES,
  IOB_EMPLOYMENT_STATUS_CODES,
  IOB_INCOME_NATURE_CODES,
  IOB_MARITAL_STATUS_CODES,
  IOB_NOMINEE_RELATIONSHIP_CODES,
  IOB_OCCUPATION_TYPE_CODES,
  IOB_RELIGION_CODES,
  IOB_SOCIAL_STATUS_CODES,
  IOB_SOURCE_OF_INCOME_CODES,
} from 'Contracts/constants/Iob';
import {
  CustomerTypeEnum,
  IobApiStepEnum,
  IobEmploymentTypeEnum,
  IobFdVariationEnum,
  IobStatusEnum,
  IobSubStatusEnum,
} from 'Contracts/enums/Iob';
import { DateTime } from 'luxon';
import { IOB_AML_STATUS, IOB_CHANNEL_IDS, IOB_RESPONSE_CODES, IOB_RISK_LEVELS } from '../contracts/constant';
import AadhaarEkycService from './AadhaarValidationEkyc';
import AadhaarOtpService from './AadhaarValidationOtp';
import AadhaarVaultRetrieveService from './AadhaarVaultRetrieve';
import AadhaarVaultStoreService, { AadhaarVaultStoreRequestDataType } from './AadhaarVaultStore';
import AmlColendingService from './AmlColending';
import CheckNegativeListService from './CheckNegativeList';
import CreateCifService, { CreateCifRequestDataType, CreateCifResponseDataType } from './CreateCif';
import DedupeService, { DedupeServiceRequestDataType } from './Dedupe';
import DepositAccountOpeningService, { DepositAccountOpeningResponseDataType } from './DepositAccountOpening';
import InquireCifService, { InquireCifRequestDataType, InquireCifResponseDataType } from './InquireCif';
import LienMarkUnmarkService, { LienMarkUnmarkResponseDataType } from './LienMarkUnmark';
import PanValidationService, { PanValidationRequestDataType } from './PanValidation';
import RiskProfileService, { RiskProfileRequestDataType } from './RiskProfile';
import { AddressType } from 'Contracts/types/Iob';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { IobApiStepToMonitoringCodeMap } from '../contracts/constant';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import Env from '@ioc:Adonis/Core/Env';
import IobHelper from '../IobHelper';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import IobCustomerService from 'App/Services/IobCustomerService';
import IobPincodeMaster from 'App/Models/IobPincodeMaster';

class IobService {
  public async handlePanValidation(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const panValidationRequestData: PanValidationRequestDataType = {
      pan: iobCustomerDetail.pan,
      name: iobCustomerDetail.fullName,
      dateOfBirth: DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('dd/MM/yyyy'),
    };

    let response;
    let responseTime;

    try {
      const panValidationService = new PanValidationService();
      const panValidationResponse = await panValidationService.call(panValidationRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        iobCustomerDetailId: iobCustomerDetail.id,
        customerId: iobCustomerDetail.customerId,
        request: panValidationRequestData,
        ...panValidationResponse,
        step: IobApiStepEnum.PAN_VALIDATION,
      });

      response = panValidationResponse?.response;
      responseTime = panValidationResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.PAN_VALIDATION,
        request: panValidationRequestData,
        error,
      });
    }

    const isPanSuccess =
      response?.responseCode === IOB_RESPONSE_CODES.SUCCESS &&
      (Utils.isProduction() ? ['y', 'e'].includes(response?.panStatus?.toLowerCase() as string) : true);

    const isNameMatch = response?.name?.toLowerCase() === 'y';
    const isDobMatch = response?.dateOfBirth?.toLowerCase() === 'y';

    const isSuccessResponse = isPanSuccess && isNameMatch && isDobMatch;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.PAN_VALIDATION],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.PAN_VALIDATION);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_PAN_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.message || response?.responseDescription,
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_PAN_VALIDATION_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_PAN_VALIDATION_API,
      eventData,
    });

    if (!isSuccessResponse) {
      const panValidationError: Array<{ field: string; message: string }> = [];

      if (!isNameMatch) {
        panValidationError.push({ field: 'fullName', message: 'Name does not match with PAN records' });
      }

      if (!isDobMatch) {
        panValidationError.push({
          field: 'birthDate',
          message: 'Birth date does not match with PAN records',
        });
      }

      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta || {}, { panValidationError }),
      });
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(Object.assign(iobCustomerDetail.meta || {}, { panValidationError })),
      });

      throw new Error('PAN validation API failed');
    } else {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta || {}, { panValidationError: null }),
      });
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(Object.assign(iobCustomerDetail.meta || {}, { panValidationError: null })),
      });
    }
  }

  public async handleCbsDedupe(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const requestUuid = Utils.uniqueString(16);
    const requestId = Utils.numberNanoId(30);
    const userId = Utils.numberNanoId(10);

    const dedupeRequestData: DedupeServiceRequestDataType = {
      requestUuid,
      pan: iobCustomerDetail.pan,
      channelId: IOB_CHANNEL_IDS.ESB,
      requestId,
      userId,
      mobileNo: String(iobCustomerDetail.mobile),
      dob: DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('dd-MM-yyyy'),
    };

    let response;
    let responseTime;

    try {
      const dedupeService = new DedupeService();
      const dedupeResponse = await dedupeService.call(dedupeRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: dedupeRequestData,
        ...dedupeResponse,
        step: IobApiStepEnum.CBS_DEDUPE,
      });

      response = dedupeResponse?.response;
      responseTime = dedupeResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.CBS_DEDUPE,
        request: dedupeRequestData,
        error,
      });
    }

    const isSuccessResponse = response?.status?.toLowerCase() === 's';

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.CBS_DEDUPE],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.CBS_DEDUPE);

    const deDupeDetails = response?.deDupeDet;
    const dedupeCustomerId = deDupeDetails?.[0]?.customerId;
    const customerType = dedupeCustomerId ? CustomerTypeEnum.ETB : CustomerTypeEnum.NTB;

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_PAN_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.message || response?.error || '',
      retryCount,
      customerType,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_CBS_DEDUPE_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_CBS_DEDUPE_API,
      eventData,
    });

    if (!isSuccessResponse) {
      throw new Error('CBS Dedupe API failed');
    }

    // NTB Flow
    if (!dedupeCustomerId) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta || {}, { userId: userId, customerType: CustomerTypeEnum.NTB }),
        },
        {
          status: IobStatusEnum.KYC_STAGE,
          subStatus: IobSubStatusEnum.DROPPED_AT_AADHAAR_SCREEN,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta || {}, { userId, customerType: CustomerTypeEnum.NTB }),
        ),
      });

      await IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_PAN,
        mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_PAN,
        appsFlyEventName: AppsFlyerEventEnum.APF_BANKING_ONBOARDING_PAN,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          screenName: CustomerScreenEnum.IOB_PAN_SCREEN,
        },
      });
    } else {
      //ETB Flow

      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta: Object.assign(iobCustomerDetail.meta || {}, {
            userId: userId,
            dedupeCustomerId,
            customerType: CustomerTypeEnum.ETB,
          }),
        },
        {
          status: IobStatusEnum.KYC_STAGE,
          subStatus: IobSubStatusEnum.ETB_CUSTOMER,
        },
      );

      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta || {}, { userId, customerType: CustomerTypeEnum.ETB }),
        ),
      });
    }
  }

  public async handleAmlColendingCheck(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const requestUuid = Utils.numberNanoId(16);
    const requestId = `COR${Utils.numberNanoId(27)}`;
    const userId = iobCustomerDetail.meta?.userId;

    const amlRequestData = {
      requestUuid,
      channelId: IOB_CHANNEL_IDS.COR,
      requestId,
      userId,
      customerName: iobCustomerDetail.fullName || '',
      country: 'IN',
      customerDob: iobCustomerDetail.birthDate
        ? DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('dd/MM/yyyy')
        : undefined,
    };

    let response;
    let responseTime;

    try {
      const amlColendingService = new AmlColendingService();
      const amlColendingResponse = await amlColendingService.call(amlRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: amlRequestData,
        ...amlColendingResponse,
        step: IobApiStepEnum.AML_COLENDING,
      });

      response = amlColendingResponse?.response;
      responseTime = amlColendingResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AML_COLENDING,
        request: amlRequestData,
        error,
      });
    }

    const responseStatus = response?.status?.toLowerCase();
    const amlStatus = response?.amlStatus?.toUpperCase();
    const isSuccessResponse = responseStatus === 'success' && amlStatus === IOB_AML_STATUS.NO_FLAGS;
    const isRejected = amlStatus === IOB_AML_STATUS.FLAGGED;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.AML_COLENDING],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.AML_COLENDING);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.message || response?.description || '',
      rejectReason: isRejected ? 'AML Flagged' : '',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_AML_COLENDING_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_AML_COLENDING_API,
      eventData,
    });

    if (isRejected) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        { rejectedDate: DateTime.now() },
        {
          status: IobStatusEnum.APPLICATION_REJECTED,
          subStatus: IobSubStatusEnum.AML_REJECT,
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

      await IobCustomerService.initiateRefund(iobCustomerDetail);

      throw new Error('AML check failed. Application rejected.');
    }

    if (!isSuccessResponse) {
      throw new Error('AML Colending check failed');
    }
  }

  public async handleCheckNegativeList(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const permanentAddress = iobCustomerDetail.permanentAddress as AddressType | undefined;

    const occupationTypeCode =
      IOB_OCCUPATION_TYPE_CODES[iobCustomerDetail.employmentType] ||
      IOB_OCCUPATION_TYPE_CODES[IobEmploymentTypeEnum.SALARIED];

    const hasMonthlySalary = iobCustomerDetail.monthlySalary !== null && iobCustomerDetail.monthlySalary !== undefined;

    const networth = hasMonthlySalary
      ? (iobCustomerDetail.monthlySalary * 12).toString()
      : (iobCustomerDetail.annualIncome ?? 0).toString();

    const monthlyIncome = hasMonthlySalary
      ? String(iobCustomerDetail.monthlySalary)
      : String(Math.floor((iobCustomerDetail.annualIncome ?? 0) / 12));

    const cityCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobCityCode(permanentAddress.pincode)) ?? ''
      : '';

    const stateCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobStateCode(permanentAddress.pincode)) ?? ''
      : '';

    const isExisting = iobCustomerDetail.customerType === CustomerTypeEnum.ETB ? 'Y' : 'N';

    const negativeListRequestData = {
      isIndividual: 'Y',
      isExisting,
      firstName: iobCustomerDetail.firstName || '',
      lastName: iobCustomerDetail.lastName || '',
      dateOfBirth: iobCustomerDetail.birthDate
        ? DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('yyyy-MM-dd')
        : undefined,
      pincode: permanentAddress?.pincode || '',
      cityCode,
      countryCode: 'IN',
      nationality: 'IN',
      residingCountry: 'India',
      networth,
      nre: 'Non NRE',
      politicallyExposedPerson: 'NO',
      relatedToPEPpersons: 'NO',
      occupationType: occupationTypeCode,
      monthlyIncome,
      telephoneMobile: String(iobCustomerDetail.mobile),
      emailId: iobCustomerDetail?.email || '',
      fatherFirstName: iobCustomerDetail?.fatherName?.split(' ')[0] || '',
      motherFirstName: iobCustomerDetail?.motherName?.split(' ')[0] || '',
      addressLine1: permanentAddress?.addressLine1 || '',
      addressLine2: permanentAddress?.addressLine2 || '',
      stateCode,
      pan: iobCustomerDetail?.pan || '',
      productsAndServices: 'Others',
      modeOfACopening: 'Online',
    };

    let response;
    let responseTime;

    try {
      const checkNegativeListService = new CheckNegativeListService();
      const negativeListApiResponse = await checkNegativeListService.call(negativeListRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: negativeListRequestData,
        ...negativeListApiResponse,
        step: IobApiStepEnum.CHECK_NEGATIVE_LIST,
      });

      response = negativeListApiResponse?.response;
      responseTime = negativeListApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.CHECK_NEGATIVE_LIST,
        request: negativeListRequestData,
        error,
      });
    }

    const responseSuccess = response?.success;
    const negativeList = response?.negativeList || [];
    const isSuccessResponse = responseSuccess && negativeList.length === 0;
    const isRejected = negativeList.length > 0;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.CHECK_NEGATIVE_LIST],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.CHECK_NEGATIVE_LIST);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.message || '',
      rejectReason: isRejected ? 'Customer in Negative List' : '',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_CHECK_NEGATIVE_LIST_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_CHECK_NEGATIVE_LIST_API,
      eventData,
    });

    if (isRejected) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        { rejectedDate: DateTime.now() },
        {
          status: IobStatusEnum.APPLICATION_REJECTED,
          subStatus: IobSubStatusEnum.NEGATIVE_LIST,
        },
      );

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { rejectedDate: DateTime.now() });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_NEGATIVE_LIST_REJECT,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }

      await IobCustomerService.initiateRefund(iobCustomerDetail);

      throw new Error('Customer found in negative list. Application rejected.');
    }

    if (!responseSuccess) {
      throw new Error('Check Negative List API failed');
    }
  }

  public async handleRiskProfile(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const permanentAddress = iobCustomerDetail.permanentAddress as AddressType | undefined;

    const occupationTypeCode =
      IOB_OCCUPATION_TYPE_CODES[iobCustomerDetail.employmentType] ||
      IOB_OCCUPATION_TYPE_CODES[IobEmploymentTypeEnum.SALARIED];

    const networth = iobCustomerDetail.monthlySalary
      ? (iobCustomerDetail.monthlySalary * 12).toString()
      : iobCustomerDetail.annualIncome?.toString() || '0';

    const cityCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobCityCode(permanentAddress.pincode)) ?? ''
      : '';

    const stateCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobStateCode(permanentAddress.pincode)) ?? ''
      : '';

    const isExisting = iobCustomerDetail.customerType === CustomerTypeEnum.ETB ? 'Y' : 'N';
    const riskProfileRequestData: RiskProfileRequestDataType = {
      firstName: iobCustomerDetail.firstName || '',
      lastName: iobCustomerDetail.lastName || '',
      dateOfBirth: iobCustomerDetail.birthDate
        ? DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('yyyy-MM-dd')
        : '',
      emailId: iobCustomerDetail.email || '',
      pan: iobCustomerDetail.pan || '',
      telephoneMobile: String(iobCustomerDetail.mobile),
      addressLine1: permanentAddress?.addressLine1 || '',
      addressLine2: permanentAddress?.addressLine2 || '',
      cityCode,
      stateCode,
      pincode: permanentAddress?.pincode || '',
      countryCode: 'IN',
      occupationType: occupationTypeCode,
      monthlyIncome: iobCustomerDetail.annualIncome
        ? Math.floor(iobCustomerDetail.annualIncome / 12).toString()
        : iobCustomerDetail.monthlySalary?.toString() || '0',
      networth,
      politicallyExposedPerson: 'NO',
      relatedToPEPpersons: 'NO',
      beneficialOwnership: 'NO',
      nationality: 'IN',
      residingCountry: 'India',
      countryOfTaxation: 'IN',
      nre: 'Non NRE',
      modeOfACopening: 'Online',
      modeOfOperations: 'Singly',
      isIndividual: 'Y',
      isExisting: isExisting,
      fatherFirstName: iobCustomerDetail?.fatherName?.split(' ')[0] || '',
      motherFirstName: iobCustomerDetail?.motherName?.split(' ')[0] || '',
      productsAndServices: 'Others',
    };

    let response;
    let responseTime;

    try {
      const riskProfileService = new RiskProfileService();
      const riskProfileApiResponse = await riskProfileService.call(riskProfileRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: riskProfileRequestData,
        ...riskProfileApiResponse,
        step: IobApiStepEnum.RISK_PROFILE,
      });

      response = riskProfileApiResponse?.response;
      responseTime = riskProfileApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.RISK_PROFILE,
        request: riskProfileRequestData,
        error,
      });
    }

    const responseSuccess = response?.success;
    const riskLevel = response?.riskLevel;
    const isSuccessResponse = responseSuccess;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.RISK_PROFILE],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.RISK_PROFILE);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.message || '',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_RISK_PROFILE_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_RISK_PROFILE_API,
      eventData,
    });

    if (!responseSuccess) {
      throw new Error('Risk Profile API failed');
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta || {}, {
        riskLevel: riskLevel,
        riskScore: response?.score,
      }),
    });
  }

  public async handleAadhaarOtp(iobCustomerDetail: IobCustomerDetail, data: { aadhaar: string }): Promise<void> {
    const transactionId = Utils.numberNanoId(6);
    const stan = Utils.numberNanoId(6);
    const rrn = `${Utils.numberNanoId(6)}${stan}`;

    const requestData = {
      pan: `6071260${data.aadhaar}`,
      stan,
      rrn,
      transactionId,
      type: 'A',
      ch: '01',
    };

    let response;
    let responseTime;

    try {
      const aadhaarOtpService = new AadhaarOtpService();
      const aadhaarOtpResponse = await aadhaarOtpService.call(requestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: requestData,
        ...aadhaarOtpResponse,
        step: IobApiStepEnum.AADHAAR_VALIDATION_OTP,
      });

      response = aadhaarOtpResponse?.response;
      responseTime = aadhaarOtpResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AADHAAR_VALIDATION_OTP,
        request: requestData,
        error,
      });
    }

    const isSuccessResponse = response?.responseCode === '00';

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.AADHAAR_VALIDATION_OTP],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.AADHAAR_VALIDATION_OTP);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      failedReason: isSuccessResponse ? '' : response?.responseMessage || 'Failed to send Aadhaar OTP',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_AADHAAR_OTP_REQUEST_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_AADHAAR_OTP_REQUEST_API,
      eventData,
    });

    await IobHelper.sendApiEvent({
      appsFlyEventName: AppsFlyerEventEnum.APF_BANKING_ONBOARDING_AADHAR_VALIDATE,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        apiStatus: isSuccessResponse ? 'success' : 'failure',
        screenName: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      },
    });

    if (!isSuccessResponse) {
      throw new UnProcessableException(response?.responseMessage || 'Failed to send Aadhaar OTP. Please try again.');
    }

    const aadharVaultData = await this.handleAadhaarVaultRetrieve({
      iobCustomerDetail,
      aadhaar: data.aadhaar,
      referenceType: 'A',
      screen: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      lastApiCalled: IobApiStepEnum.AADHAAR_VALIDATION_OTP,
      nextApiToCall: IobApiStepEnum.AADHAAR_VALIDATION_EKYC,
    });

    let aadhaarReferenceNumber = aadharVaultData.referenceNumber;
    if (!aadhaarReferenceNumber) {
      const { referenceNumber } = await this.handleAadhaarVaultStore(iobCustomerDetail, { aadhaarNo: data.aadhaar });
      aadhaarReferenceNumber = referenceNumber;
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, { transactionId, aadhaarReferenceNumber }),
      },
      {
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.DROPPED_AT_AADHAAR_OTP_SCREEN,
      },
    );
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta ?? {}, { transactionId, aadhaarReferenceNumber }),
      ),
    });
  }

  public async handleAadhaarOtpEkyc(iobCustomerDetail: IobCustomerDetail, data: { otp: string }): Promise<void> {
    const { aadhaar } = await this.handleAadhaarVaultRetrieve({
      iobCustomerDetail,
      referenceType: 'R',
      aadhaarReferenceNumber: iobCustomerDetail.meta?.aadhaarReferenceNumber as string,
      screen: CustomerScreenEnum.IOB_AADHAAR_OTP_SCREEN,
      lastApiCalled: IobApiStepEnum.AADHAAR_VALIDATION_OTP,
      nextApiToCall: IobApiStepEnum.AADHAAR_VALIDATION_EKYC,
    });

    if (!aadhaar) {
      throw new UnProcessableException('Aadhaar not found for the customer. Please try again.');
    }

    const stan = Utils.numberNanoId(6);
    const rrn = `${Utils.numberNanoId(6)}${stan}`;

    const requestData = {
      pan: `6071260${aadhaar}`,
      stan,
      rrn,
      transactionId: iobCustomerDetail.meta?.transactionId as string,
      otp: data.otp,
    };

    let response;
    let responseTime;

    try {
      const aadhaarEkycService = new AadhaarEkycService();
      const aadhaarEkycResponse = await aadhaarEkycService.call(requestData, {
        iobCustomerDetailId: iobCustomerDetail.id,
        customerId: iobCustomerDetail.customerId,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: requestData,
        ...aadhaarEkycResponse,
        step: IobApiStepEnum.AADHAAR_VALIDATION_EKYC,
      });

      response = aadhaarEkycResponse?.response;
      responseTime = aadhaarEkycResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AADHAAR_VALIDATION_EKYC,
        request: requestData,
        error,
      });
    }

    const isSuccess = response?.responseCode === '00';

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.AADHAAR_VALIDATION_EKYC],
      status: isSuccess ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.AADHAAR_VALIDATION_EKYC);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccess ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_AADHAAR_OTP_SCREEN,
      failedReason: isSuccess ? '' : response?.responseMessage || 'Aadhaar otp verification failed',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_AADHAAR_VALIDATION_EKYC_REQUEST_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_AADHAAR_VALIDATION_EKYC_REQUEST_API,
      eventData,
    });

    if (!isSuccess) {
      throw new UnProcessableException('Aadhaar verification failed. Please try again.');
    }

    const aadhaarAddress = response?.address;

    const { addressLine1, addressLine2 } = this.splitAadhaarAddress(
      aadhaarAddress?.careOf,
      aadhaarAddress?.house,
      aadhaarAddress?.street,
      aadhaarAddress?.district,
      aadhaarAddress?.vtc,
      aadhaarAddress?.state,
    );

    const permanentAddress: AddressType = {
      addressLine1,
      addressLine2,
      city: aadhaarAddress?.vtc || '',
      state: aadhaarAddress?.state || '',
      pincode: aadhaarAddress?.pincode || '',
    };

    const fdVariation = await this.assignFdVariation();

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        permanentAddress,
        meta: Object.assign(iobCustomerDetail.meta ?? {}, { aadhaarSuccessAt: DateTime.now(), fdVariation }),
      },
      {
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
      },
    );
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(Object.assign(iobCustomerDetail.meta ?? {}, { aadhaarSuccessAt: DateTime.now() })),
    });

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_AADHAR,
      mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_AADHAR,
      appsFlyEventName: AppsFlyerEventEnum.APF_BANKING_ONBOARDING_AADHAR,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        screenName: CustomerScreenEnum.IOB_AADHAAR_OTP_SCREEN,
      },
    });
  }

  public async handleAadhaarVaultStore(
    iobCustomerDetail: IobCustomerDetail,
    data: { aadhaarNo: string },
  ): Promise<{ referenceNumber: string }> {
    const requestData: AadhaarVaultStoreRequestDataType = {
      aadhaarNo: data.aadhaarNo,
      transactionId: Utils.numberNanoId(10),
    };

    let response;
    let responseTime;

    try {
      const vaultStoreService = new AadhaarVaultStoreService();
      const vaultStoreResponse = await vaultStoreService.call(requestData, {
        iobCustomerDetailId: iobCustomerDetail.id,
        customerId: iobCustomerDetail.customerId,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: requestData,
        ...vaultStoreResponse,
        step: IobApiStepEnum.AADHAAR_VAULT_STORE,
      });

      response = vaultStoreResponse?.response;
      responseTime = vaultStoreResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AADHAAR_VAULT_STORE,
        request: requestData,
        error,
      });
    }

    const referenceNumber = response?.Stresp?.refno;
    const isSuccess = response?.Stresp?.status?.toLowerCase() === 'success' && referenceNumber;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.AADHAAR_VAULT_STORE],
      status: isSuccess ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.AADHAAR_VAULT_STORE);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccess ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_AADHAAR_SCREEN,
      failedReason: isSuccess ? '' : response?.Stresp?.status || 'Failed to store Aadhaar in vault',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_AADHAAR_VAULT_STORE_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_AADHAAR_VAULT_STORE_API,
      eventData,
    });

    if (!isSuccess) {
      throw new UnProcessableException(
        "We couldn't process your Aadhaar details right now. Please try again in a moment.",
      );
    }

    return {
      referenceNumber,
    };
  }

  public async handleAadhaarVaultRetrieve({
    iobCustomerDetail,
    aadhaar,
    aadhaarReferenceNumber,
    referenceType,
    screen,
    lastApiCalled,
    nextApiToCall,
  }: {
    iobCustomerDetail: IobCustomerDetail;
    aadhaar?: string;
    aadhaarReferenceNumber?: string;
    referenceType: 'A' | 'R';
    screen: CustomerScreenEnum;
    lastApiCalled: IobApiStepEnum;
    nextApiToCall: IobApiStepEnum;
  }): Promise<Partial<{ aadhaar: string; referenceNumber: string }>> {
    if (referenceType === 'R' && !aadhaarReferenceNumber) {
      throw new UnProcessableException('Aadhaar reference number not found.');
    }

    if (referenceType === 'A' && !aadhaar) {
      throw new UnProcessableException('Aadhaar not found.');
    }

    const requestData = {
      requestReference: aadhaarReferenceNumber ?? aadhaar,
      txn: Utils.numberNanoId(10),
      referenceType,
    };

    let response;
    let responseTime;

    try {
      const vaultRetrieveService = new AadhaarVaultRetrieveService();
      const vaultRetrieveResponse = await vaultRetrieveService.call(requestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: requestData,
        ...vaultRetrieveResponse,
        step: IobApiStepEnum.AADHAAR_VAULT_RETRIEVE,
      });

      response = vaultRetrieveResponse?.response;
      responseTime = vaultRetrieveResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AADHAAR_VAULT_RETRIEVE,
        request: requestData,
        error,
      });
    }

    const aadhaarNo = response?.Rtresp?.Aadhaarno;
    const referenceNumber = response?.Rtresp?.refno;
    const isSuccess = !!aadhaarNo || !!referenceNumber;

    MonitoringService.logMetric({
      payload: { referenceType: requestData.referenceType },
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.AADHAAR_VAULT_RETRIEVE],
      status: isSuccess ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.AADHAAR_VAULT_RETRIEVE);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccess ? 'success' : 'failure',
      screenName: screen,
      failedReason: isSuccess ? '' : response?.Rtresp?.retm || 'Failed to retrieve Aadhaar from vault',
      retryCount,
      lastApiCalled,
      nextApiToCall,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_AADHAAR_VAULT_RETRIEVE_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_AADHAAR_VAULT_RETRIEVE_API,
      eventData,
    });

    return {
      aadhaar: aadhaarNo,
      referenceNumber,
    };
  }

  public async handleCreateCif(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    if (iobCustomerDetail.meta?.cifCustomerId) {
      return;
    }

    const createCifResponseLog = await this.getLatestRequestResponseLog(
      iobCustomerDetail.id,
      IobApiStepEnum.CREATE_CIF,
    );

    const createCifResponse = createCifResponseLog?.response as CreateCifResponseDataType | undefined;

    if (createCifResponse?.status?.toLowerCase() === 's' && createCifResponse?.cifId) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta || {}, { cifCustomerId: createCifResponse.cifId }),
      });
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(
          Object.assign(iobCustomerDetail.meta || {}, { cifCustomerId: createCifResponse.cifId }),
        ),
      });
      return;
    }

    const permanentAddress = iobCustomerDetail.permanentAddress as AddressType | undefined;
    const employmentType = iobCustomerDetail.employmentType || IobEmploymentTypeEnum.SALARIED;
    const occupationCode = IOB_OCCUPATION_TYPE_CODES[employmentType];
    const customerTypeCode = IOB_CUSTOMER_TYPE_CODES[employmentType];
    const incomeSourceCode = IOB_SOURCE_OF_INCOME_CODES[employmentType];
    const employmentStatusCode = IOB_EMPLOYMENT_STATUS_CODES[employmentType];
    const incomeNatureCode = IOB_INCOME_NATURE_CODES[employmentType];
    const religionCode = IOB_RELIGION_CODES[iobCustomerDetail.religion?.toUpperCase()] || IOB_RELIGION_CODES.OTHERS;
    const maritalStatusCode =
      IOB_MARITAL_STATUS_CODES[iobCustomerDetail.maritalStatus?.toUpperCase()] || IOB_MARITAL_STATUS_CODES.SINGLE;
    const socialStatusCode =
      IOB_SOCIAL_STATUS_CODES[iobCustomerDetail.socialStatus?.toUpperCase()] || IOB_SOCIAL_STATUS_CODES.GENERAL;
    const totalIncome = iobCustomerDetail.monthlySalary
      ? (iobCustomerDetail.monthlySalary * 12).toString()
      : iobCustomerDetail.annualIncome?.toString() || '00';

    const salutation = iobCustomerDetail.gender === GenderEnum.MALE ? 'MR.' : 'MRS.';
    const genderCode = iobCustomerDetail.gender === GenderEnum.MALE ? 'M' : 'F';
    const organizationCode = iobCustomerDetail.gender === GenderEnum.MALE ? '41' : '42';
    const dateOfBirth = iobCustomerDetail.birthDate
      ? DateTime.fromISO(String(iobCustomerDetail.birthDate)).toFormat('dd-MM-yyyy')
      : '';
    const riskLevel = (iobCustomerDetail.meta?.riskLevel as string) || IOB_RISK_LEVELS.LOW;
    const riskActivityCode =
      riskLevel === IOB_RISK_LEVELS.HIGH ? '3099' : riskLevel === IOB_RISK_LEVELS.MEDIUM ? '2099' : '1099';
    const riskPerceptionCode =
      riskLevel === IOB_RISK_LEVELS.HIGH ? 'RIP3' : riskLevel === IOB_RISK_LEVELS.MEDIUM ? 'RIP2' : 'RIP1';

    const aadhaarReferenceNumber = iobCustomerDetail.meta?.aadhaarReferenceNumber as string;

    const { aadhaar: aadhaarNo } = await this.handleAadhaarVaultRetrieve({
      iobCustomerDetail,
      aadhaarReferenceNumber,
      referenceType: 'R',
      screen: CustomerScreenEnum.IOB_VKYC_SCREEN,
      lastApiCalled: IobApiStepEnum.VKYC_STATUS,
      nextApiToCall: IobApiStepEnum.CREATE_CIF,
    });

    if (!aadhaarNo) {
      throw new Error('Failed to retrieve Aadhaar number from vault.');
    }

    const requestUuid = Utils.numberNanoId(16);
    const requestId = `ESB${Utils.numberNanoId(27)}`;
    const userId = iobCustomerDetail.meta?.userId;
    const refNumber = iobCustomerDetail.meta?.aadhaarReferenceNumber || '';

    const cityCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobCityCode(permanentAddress.pincode)) ?? ''
      : '';

    const stateCode = permanentAddress?.pincode
      ? (await IobMasterService.getIobStateCode(permanentAddress.pincode)) ?? ''
      : '';

    const createCifRequestData: CreateCifRequestDataType = {
      requestUuid,
      channelId: 'ESB',
      requestId,
      userId: userId as string,
      makerId: 'FIVUSR',
      checkerId: 'FIVUSR',
      salutation,
      firstName: iobCustomerDetail.firstName || '',
      middleName: iobCustomerDetail.middleName || '',
      lastName: iobCustomerDetail.lastName || '',
      dateOfBirth,
      placeOfBirth: cityCode,
      countryOfBirth: 'IN',
      gender: genderCode,
      fatherName: iobCustomerDetail.fatherName,
      motherName: iobCustomerDetail.motherName,
      maritalStatus: maritalStatusCode,
      spouseName: iobCustomerDetail?.spouseName || '',
      residentStatus: 'RES',
      organizationCode,
      occupationCode,
      eduQualification: iobCustomerDetail?.highestQualification,
      religionCode,
      socialStatus: socialStatusCode,
      customerType: customerTypeCode,
      tdsSlabRate: '10',
      staffFlag: 'N',
      nreFlag: 'N',
      purpose: '1',
      incomeSource: incomeSourceCode,
      totalIncome,
      riskPerception: riskPerceptionCode,
      riskActivity: riskActivityCode,
      employmentStatus: employmentStatusCode,
      incomeNature: incomeNatureCode,
      countryCode: 'IN',
      stateCode,
      address1: this.sanitizeAddressField(permanentAddress?.addressLine1),
      address2: this.sanitizeAddressField(permanentAddress?.addressLine2),
      cityCode,
      pinCode: permanentAddress?.pincode || '',
      mobile: String(iobCustomerDetail.mobile),
      emailId: iobCustomerDetail.email,
      panNo: iobCustomerDetail.pan,
      aadharNo: aadhaarNo,
      addressProof: 'ADHAR',
      addressProofIssueBy: 'UIDAI',
      addressProofNo: aadhaarNo,
      addressProofPlace: cityCode,
      idProof: 'PAN',
      idProofIssueBy: 'ITD',
      idProofNo: iobCustomerDetail.pan,
      idProofPlace: cityCode,
      brCode: '0109',
      refNumber,
    };

    let response;
    let responseTime;

    try {
      const createCifService = new CreateCifService();
      const createCifApiResponse = await createCifService.call(createCifRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: createCifRequestData,
        ...createCifApiResponse,
        step: IobApiStepEnum.CREATE_CIF,
      });

      response = createCifApiResponse?.response;
      responseTime = createCifApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.CREATE_CIF,
        request: createCifRequestData,
        error,
      });
    }

    const responseStatus = response?.status?.toLowerCase();
    const cifId = response?.cifId;
    const errorDescription = response?.errorDescription;
    const isSuccessResponse = responseStatus === 's' && !!cifId;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.CREATE_CIF],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.CREATE_CIF);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      failedReason: isSuccessResponse ? '' : errorDescription || 'Create CIF API failed',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_CREATE_CIF_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_CREATE_CIF_API,
      eventData,
    });

    if (!isSuccessResponse) {
      throw new Error(errorDescription || 'Create CIF API failed');
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta || {}, { cifCustomerId: cifId }),
    });
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(Object.assign(iobCustomerDetail.meta || {}, { cifCustomerId: cifId })),
    });
  }

  public async handleInquireCif(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const dedupeCustomerId = iobCustomerDetail.meta?.dedupeCustomerId as string | undefined;
    const userId = iobCustomerDetail.meta?.userId as string | undefined;

    if (!dedupeCustomerId || !userId) {
      throw new Error('Dedupe Customer ID or user ID not found.');
    }

    const inquireCifRequestData: InquireCifRequestDataType = {
      requestUuid: Utils.numberNanoId(16),
      channelId: IOB_CHANNEL_IDS.COR,
      requestId: `COR${Utils.numberNanoId(27)}`,
      userId,
      customerId: dedupeCustomerId,
    };

    let response: InquireCifResponseDataType | undefined;
    let responseTime;

    try {
      const inquireCifService = new InquireCifService();
      const inquireCifApiResponse = await inquireCifService.call(inquireCifRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: inquireCifRequestData,
        ...inquireCifApiResponse,
        step: IobApiStepEnum.INQUIRE_CIF,
      });

      response = inquireCifApiResponse?.response as InquireCifResponseDataType | undefined;
      responseTime = inquireCifApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.INQUIRE_CIF,
        request: inquireCifRequestData,
        error,
      });
    }

    const isSuccessResponse = response?.status?.toLowerCase() === 's';

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.INQUIRE_CIF],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.INQUIRE_CIF);

    const isRequiredKycDataMissing = !response?.aadhaarNo;

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse && !isRequiredKycDataMissing ? 'success' : 'failure',
      screenName: isRequiredKycDataMissing
        ? CustomerScreenEnum.IOB_REJECTION_SCREEN
        : CustomerScreenEnum.IOB_PAN_SCREEN,
      failedReason: isRequiredKycDataMissing
        ? 'Kyc data missing'
        : isSuccessResponse
        ? ''
        : response?.remarks || 'Inquire CIF API failed',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_INQUIRE_CIF_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_INQUIRE_CIF_API,
      eventData,
    });

    if (!isSuccessResponse) {
      throw new Error('Inquire CIF API failed');
    }

    const sanitizedInquireCifData = this.sanitizeInquireCifData(response as InquireCifResponseDataType);

    const maritalStatusKey = Object.entries(IOB_MARITAL_STATUS_CODES).find(
      ([, value]) => value === sanitizedInquireCifData.maritalStatus,
    )?.[0];

    const pincodeMaster = sanitizedInquireCifData.pinCode
      ? await IobPincodeMaster.query().where('pincode', sanitizedInquireCifData.pinCode).first()
      : null;

    const fdVariation = await this.assignFdVariation();

    const mappingStatus = isRequiredKycDataMissing
      ? {
          status: IobStatusEnum.APPLICATION_REJECTED,
          subStatus: IobSubStatusEnum.INCOMPLETE_KYC_DETAILS,
        }
      : {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
        };

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, {
          cifCustomerId: sanitizedInquireCifData.cifId,
          fdVariation,
        }),
        fatherName: sanitizedInquireCifData.fatherName,
        motherName: sanitizedInquireCifData.motherName,
        gender: sanitizedInquireCifData.gender === 'M' ? GenderEnum.MALE : GenderEnum.FEMALE,
        maritalStatus: maritalStatusKey,
        permanentAddress: {
          addressLine1: sanitizedInquireCifData.addressLine1,
          addressLine2: sanitizedInquireCifData.addressLine2,
          city: pincodeMaster?.city,
          state: pincodeMaster?.state,
          pincode: sanitizedInquireCifData.pinCode,
        },
      },
      {
        status: mappingStatus.status,
        subStatus: mappingStatus.subStatus,
      },
    );

    if (isRequiredKycDataMissing) {
      return;
    }

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_VKYC_SKIPPED,
      mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_VKYC_SKIPPED,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        screenName: CustomerScreenEnum.IOB_PAN_SCREEN,
      },
    });
  }

  private sanitizeInquireCifData(response: InquireCifResponseDataType): {
    cifId: string;
    fatherName: string;
    motherName: string;
    gender: string;
    maritalStatus: string;
    pinCode: string;
    addressLine1: string;
    addressLine2: string;
  } {
    const sanitizeAlpha = (value: unknown): string => {
      return String(value ?? '')
        .replace(/\s+/g, '')
        .replace(/[^a-zA-Z]/g, '')
        .trim();
    };

    const sanitizeDigits = (value: unknown): string => {
      return String(value ?? '').replace(/\D/g, '');
    };

    const sanitizeName = (value: unknown): string => {
      return String(value ?? '')
        .replace(/[^a-zA-Z\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const fullAddress = [response?.address1, response?.address2, response?.district].filter(Boolean).join(' ');
    const { addressLine1, addressLine2 } = this.wrapAddressIntoLines(fullAddress);

    return {
      cifId: sanitizeDigits(response?.cifId),
      fatherName: sanitizeName(response?.fatherName),
      motherName: sanitizeName(response?.motherName),
      gender: sanitizeAlpha(response?.gender).toUpperCase(),
      maritalStatus: sanitizeDigits(response?.maritalStatus) || '',
      pinCode: sanitizeDigits(response?.pinCode) || '',
      addressLine1,
      addressLine2,
    };
  }

  public async handleDepositAccountOpening(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    if (iobCustomerDetail.meta?.depositAccountOpeningNo) {
      return;
    }

    const depositAccountResponseLog = await this.getLatestRequestResponseLog(
      iobCustomerDetail.id,
      IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING,
    );

    const depositAccountResponse = depositAccountResponseLog?.response as
      | DepositAccountOpeningResponseDataType
      | undefined;

    if (depositAccountResponse?.status === 'SUCCESS' && depositAccountResponse?.accountId) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta || {}, {
          depositAccountOpeningNo: depositAccountResponse.accountId,
        }),
      });
      return;
    }

    const cifCustomerId = iobCustomerDetail.meta?.cifCustomerId;
    if (!cifCustomerId) {
      throw new Error('CIF Customer ID not found. Please create CIF first.');
    }

    const nomineeAddress = iobCustomerDetail.nomineeAddress as AddressType | undefined;
    const fdAmount = iobCustomerDetail.meta?.fdAmount?.toString();

    const nomineeRelationCode =
      IOB_NOMINEE_RELATIONSHIP_CODES[iobCustomerDetail.relationshipWithNominee?.toUpperCase()] ||
      IOB_NOMINEE_RELATIONSHIP_CODES.OTHER;

    const nomineeBirthDate = iobCustomerDetail?.nomineeBirthDate?.toISO() || '';

    const requestUuid = Utils.numberNanoId(32);
    const nomineeRegNum = Utils.numberNanoId(13); //need to clarify the format of nominee registration number

    const nomineeCityCode = nomineeAddress?.pincode
      ? (await IobMasterService.getIobCityCode(nomineeAddress.pincode)) ?? ''
      : '';

    const nomineeStateCode = nomineeAddress?.pincode
      ? (await IobMasterService.getIobStateCode(nomineeAddress.pincode)) ?? ''
      : '';

    const customerShortName = iobCustomerDetail.firstName?.toUpperCase()?.substring(0, 10) || '';

    const age = Math.floor(DateTime.now().diff(iobCustomerDetail.birthDate, 'years').years);

    const intRateCode = age >= 60 ? 'TDSRC' : 'TDGEN';

    const depositAccountRequestData = {
      requestUuid,
      channelId: IOB_CHANNEL_IDS.CRD,
      customerId: cifCustomerId,
      schemeCode: 'RDP',
      schemeType: 'TDA',
      accountCurrency: 'INR',
      accountName: iobCustomerDetail.nameOnCard?.toUpperCase() || iobCustomerDetail.fullName?.toUpperCase() || '',
      accountShortName: customerShortName,
      accountStmtMode: 'N',
      despatchMode: 'N',
      initialDepositAmount: fdAmount,
      initialDepositCurrency: 'INR',
      depositTermMonths: '12',
      depositTermDays: '0',
      autoCloseOnMaturityFlag: 'N',
      autoRenewalFlag: 'U',
      transactionType: 'T',
      transactionSubType: 'CI',
      debitAccountId: Env.get('IOB_DEPOSIT_DEBIT_ACCOUNT_NUMBER'),
      nomineeRegNum,
      nomineeName: iobCustomerDetail.nomineeFullName?.toUpperCase() || '',
      nomineeRelationType: nomineeRelationCode,
      nomineeAddr1: this.sanitizeDepositAccountAddressField(nomineeAddress?.addressLine1),
      nomineeAddr2: this.sanitizeDepositAccountAddressField(nomineeAddress?.addressLine2),
      nomineeCity: nomineeCityCode,
      nomineeStateProv: nomineeStateCode,
      nomineePostalCode: nomineeAddress?.pincode,
      nomineeCountry: 'IN',
      nomineeMinorFlag: 'N',
      nomineeBirthDate: nomineeBirthDate,
      nomineePercent: '100.0',
      solId: Utils.isProduction() ? '0109' : '0204',
      xferIndCode: 'O',
      customDataChannelId: 'TBK',
      tranCreMode: 'O',
      intRateCode,
      customDataAutoRenewalFlag: 'U',
      modeOfOperation: 'SO',
    };

    let response;
    let responseTime;

    try {
      const depositAccountOpeningService = new DepositAccountOpeningService();
      const depositAccountApiResponse = await depositAccountOpeningService.call(depositAccountRequestData, {
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: depositAccountRequestData,
        ...depositAccountApiResponse,
        step: IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING,
      });

      response = depositAccountApiResponse?.response;
      responseTime = depositAccountApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING,
        request: depositAccountRequestData,
        error,
      });
    }

    const responseStatus = response?.status?.toLowerCase();
    const accountId = response?.accountId;
    const errorDescription = response?.errorDescription;
    const isSuccessResponse = responseStatus === 'success' && !!accountId;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      failedReason: isSuccessResponse ? '' : errorDescription || 'Deposit Account Opening API failed',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_DEPOSIT_ACCOUNT_OPENING_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_DEPOSIT_ACCOUNT_OPENING_API,
      eventData,
    });

    if (!isSuccessResponse) {
      throw new Error(errorDescription || 'Deposit Account Opening API failed');
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta || {}, { depositAccountOpeningNo: accountId }),
    });
  }

  public async handleLienMark(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const lienMarkResponseLog = await this.getLatestRequestResponseLog(iobCustomerDetail.id, IobApiStepEnum.LIEN_MARK);

    const lienMarkResponse = lienMarkResponseLog?.response as LienMarkUnmarkResponseDataType | undefined;

    if (lienMarkResponse?.status === 'S' && lienMarkResponse?.blockId) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta || {}, { lienBlockId: lienMarkResponse.blockId }),
      });
      return;
    }

    const depositAccountNo = iobCustomerDetail.meta?.depositAccountOpeningNo;
    if (!depositAccountNo) {
      throw new Error('Deposit Account Number not found. Please create deposit account first.');
    }

    const fdAmount = iobCustomerDetail.meta?.fdAmount?.toString() || '';
    if (!fdAmount) {
      throw new Error('FD amount not found. Cannot proceed with lien mark.');
    }

    const requestUuid = Utils.uniqueString(19);
    const requestId = `LOS${Utils.numberNanoId(27)}`;

    const lienMarkRequestData = {
      requestUuid,
      channelId: IOB_CHANNEL_IDS.COR,
      requestId,
      checkerId: 'SYSTEM',
      makerId: 'SYSTEM',
      userId: iobCustomerDetail.meta?.userId,
      lienType: 'M',
      blockAmount: fdAmount,
      accountNumber: depositAccountNo,
      reason: 'LIEN MARK',
      blockId: 'null',
    };

    let response;
    let responseTime;

    try {
      const lienMarkUnmarkService = new LienMarkUnmarkService();
      const lienMarkApiResponse = await lienMarkUnmarkService.call(lienMarkRequestData, {
        iobCustomerDetailId: iobCustomerDetail.id,
        customerId: iobCustomerDetail.customerId,
      });

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: lienMarkRequestData,
        ...lienMarkApiResponse,
        step: IobApiStepEnum.LIEN_MARK,
      });

      response = lienMarkApiResponse?.response;
      responseTime = lienMarkApiResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.LIEN_MARK,
        request: lienMarkRequestData,
        error,
      });
    }

    const responseStatus = response?.status?.toLowerCase();
    const responseBlockId = response?.blockId;
    const remarks = response?.remarks;
    const isSuccessResponse = responseStatus === 's' && !!responseBlockId;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.LIEN_MARK],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.LIEN_MARK);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: isSuccessResponse ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      failedReason: isSuccessResponse ? '' : remarks || 'Lien Mark API failed',
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_LIEN_MARK_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_LIEN_MARK_API,
      eventData,
    });

    if (!isSuccessResponse) {
      throw new Error(remarks || 'Lien Mark API failed');
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta || {}, { lienBlockId: responseBlockId }),
    });
  }

  private wrapAddressIntoLines(fullAddress: string, maxLength = 50): { addressLine1: string; addressLine2: string } {
    const words = fullAddress.replace(/\s+/g, ' ').trim().split(' ');

    let addressLine1 = '';
    let addressLine2 = '';
    let onLine2 = false;

    for (const word of words) {
      if (!onLine2) {
        const line1Candidate = (addressLine1 + ' ' + word).trim();
        if (line1Candidate.length <= maxLength) {
          addressLine1 = line1Candidate;
          continue;
        }
        onLine2 = true;
      }

      const line2Candidate = (addressLine2 + ' ' + word).trim();
      if (line2Candidate.length <= maxLength) {
        addressLine2 = line2Candidate;
      } else {
        break;
      }
    }

    return { addressLine1, addressLine2 };
  }

  private splitAadhaarAddress(
    careOf?: string,
    house?: string,
    street?: string,
    district?: string,
    vtc?: string,
    state?: string,
    maxLength = 50,
  ): { addressLine1: string; addressLine2: string } {
    const normalize = (v?: string): string | undefined => v?.trim().replace(/\s+,/g, ',').replace(/,+$/, '');

    const fields = [careOf, house, street, district, vtc, state].map(normalize).filter(Boolean);

    const fullAddress = fields.join(', ');

    return this.wrapAddressIntoLines(fullAddress, maxLength);
  }

  public sanitizeAddressField(address: string | undefined): string {
    if (!address) {
      return '';
    }
    // Replace any character NOT matching the allowed pattern with a space
    return address
      .replace(/[^a-zA-Z0-9 ,#_:'/;-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private sanitizeDepositAccountAddressField(address: string | undefined): string {
    if (!address) {
      return '';
    }

    return address
      .toUpperCase()
      .replace(/[^a-zA-Z0-9\s,.\-\/#]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private async assignFdVariation(): Promise<IobFdVariationEnum | null> {
    return IobFdVariationEnum.VARIATION_A;
  }

  private async getLatestRequestResponseLog(
    iobCustomerDetailId: number,
    step: IobApiStepEnum,
  ): Promise<IobRequestResponseLog | null> {
    return await IobRequestResponseLog.query()
      .where('iobCustomerDetailId', iobCustomerDetailId)
      .andWhere('step', step)
      .orderBy('createdAt', 'desc')
      .first();
  }
}

export default new IobService();
