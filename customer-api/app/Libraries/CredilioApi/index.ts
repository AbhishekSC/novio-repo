import FetchCustomerProfileService, { FetchCustomerProfileResponseDataType } from './FetchCustomerProfile';
import GetPanDetailService, { GetPanDetailsResponseDataType } from './GetPanDetails';
import PincodeDetailService, { PincodeDetailsResponseDataType } from './PincodeDetails';
import { CredilioApiStatusEnum, CredilioStepEnum } from './contracts/enum/core';
import RecommendationService, { RecommendationRequestType, RecommendationResponseType } from './Recommendation';
import { CreditCardLeadResponseType } from './CreditCardLead';
import CreditCardLeadService from './CreditCardLead';
import FetchCustomerCreditCardService, { FetchCreditCardsResponseDataType } from './FetchCustomerCreditCards';
import UtmLeadService, { UtmLeadRequestType, UtmLeadResponseType } from './UtmLead';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import CreditCardApplicationListApiService, {
  CreditCardApplicationListResponseType,
} from './CreditCardApplicationList';
import CustomerHistoryApiService, { CustomerHistoryResponseType } from './CustomerHistory';
import CustomerStatusSubStatusMapping from 'App/Models/CustomerStatusSubStatusMapping';
import CustomerStatusSubStatusMappingService from 'App/Services/CustomerStatusSubStatusMappingService';
import Customer from 'App/Models/Customer';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import FetchCreditCardApplicationsApiService, {
  FetchCreditCardApplicationsResponseType,
} from './FetchCreditCardApplications';
import CreditCardMasterApiService from 'App/Libraries/CredilioApi/CreditCardMaster';
import { HttpMethodEnum } from 'Contracts/enums/Core';

import NewUserService, { NewUserRequestType, NewUserResponseType } from './CreditCardLead/User';
import SbmLeadService, { SbmLeadRequestType, SbmLeadResponseType } from 'App/Libraries/CredilioApi/SbmLead';
import CredilioLeadCardIssuedStatus, {
  CredilioLeadCardIssuedStatusResponseType,
} from 'App/Libraries/CredilioApi/CredilioLeadCardIssuedStatus';
import UpdateStatusService, { UpdateStatusRequestType } from 'App/Libraries/CredilioApi/UpdateStatus';
import GenerateTokenService, { GenerateTokenResponseDataType } from './GenerateToken';
import D2cResumeLinkService, { D2cResumeLinkRequestType, D2cResumeLinkResponseType } from './D2cResumeJourney';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import StoreUtmDetailsService, { StoreUtmDetailsRequestType, StoreUtmDetailsResponseDataType } from './StoreUtmDetails';
import FetchCustomerLeadSourceType, { FetchCustomerLeadSourceResponseDataType } from './CustomerLeadSource';
import UpdateDcbStatusService, { UpdateDcbStatusRequestType } from './UpdateDcbStatus';
import SignzyApiService, { SignzyRequestDataType, SignzySuccessResponseType } from './Signzy';
import { DcbLeadRequestType, DcbLeadResponseType } from 'App/Libraries/DcbSpense/contract/types';
import DcbLeadService from './DcbSpenseLead';
import YesBankLeadService, { YesBankLeadRequestType, YesBankLeadResponseType } from './YesBankLead';
import GetPincodeBasedServiceableLenders, {
  PincodeServiceableLendersResponseDataType,
} from './GetPincodeBasedServiceableLenders';
import VerifyPan, { VerifyPanRequestType, VerifyPanResponseType } from './VerifyPan';
import GetOrganizationAttributeService, {
  GetOrganizationRequestDataType,
  GetOrganizationResponseDataType,
} from './GetOrganizationAttribute';
import Utils from 'App/Utils/Utils';
import UpdateDcbCreditCardService, { UpdateDcbCreditCardRequestType } from './UpdateDcbCreditCard';
import UpdateFdAmountService from './UpdateFdAmount';
import MarkLeadExpiredService, { MarkLeadExpiredResponseType } from './MarkLeadExpired';
import { IobLeadRequestType, IobLeadResponseType, IobLeadUpdateRequestType } from 'Contracts/types/Iob';
import IobLeadService from './IobLeadCreation';
import UpdateIobStatusService from './IobLeadStatusUpdate';
import UpdateCardActivationDateService from './UpdateCardActivationDate';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';

const CredilioApiCodeMappings = {
  [CredilioStepEnum.PAN_DETAILS]: MonitoringCode.CREDILIO_PAN_DETAILS,
  [CredilioStepEnum.PINCODE_DETAILS]: MonitoringCode.CREDILIO_PINCODE_DETAILS,
  [CredilioStepEnum.CHECK_PAN]: MonitoringCode.CREDILIO_CHECK_PAN,
  [CredilioStepEnum.RECOMMENDATION]: MonitoringCode.CREDILIO_RECOMMENDATION,
  [CredilioStepEnum.CREATE_LEAD]: MonitoringCode.CREDILIO_CREATE_LEAD,
  [CredilioStepEnum.CREATE_USER]: MonitoringCode.CREDILIO_CREATE_USER,
  [CredilioStepEnum.CREATE_UTM_LEAD]: MonitoringCode.CREDILIO_CREATE_UTM_LEAD,
  [CredilioStepEnum.CREATE_SBM_LEAD]: MonitoringCode.CREDILIO_CREATE_SBM_LEAD,
  [CredilioStepEnum.CREATE_DCB_LEAD]: MonitoringCode.CREDILIO_CREATE_DCB_LEAD,
  [CredilioStepEnum.D2C_RESUME_LINK]: MonitoringCode.CREDILIO_D2C_RESUME_LINK,
  [CredilioStepEnum.FETCH_CREDIT_CARDS]: MonitoringCode.CREDILIO_FETCH_CREDIT_CARDS,
  [CredilioStepEnum.BUREAU_REPORT]: MonitoringCode.CREDILIO_BUREAU_REPORT,
  [CredilioStepEnum.CREDIT_CARD_APPLICATION_LIST]: MonitoringCode.CREDILIO_CREDIT_CARD_APPLICATION_LIST,
  [CredilioStepEnum.FETCH_CREDIT_CARD_APPLICATIONS]: MonitoringCode.CREDILIO_FETCH_CREDIT_CARD_APPLICATIONS,
  [CredilioStepEnum.CUSTOMER_HISTORY]: MonitoringCode.CREDILIO_CUSTOMER_HISTORY,
  [CredilioStepEnum.CREDIT_CARD_MASTERS]: MonitoringCode.CREDILIO_CREDIT_CARD_MASTERS,
  [CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS]:
    MonitoringCode.CREDILIO_UPDATE_CREDILIO_GILD_APPLICATION_STATUS,
  [CredilioStepEnum.GENERATE_TOKEN]: MonitoringCode.CREDILIO_GENERATE_TOKEN,
  [CredilioStepEnum.BUREAU_CONSENT_REPORT]: MonitoringCode.CREDILIO_BUREAU_CONSENT_REPORT,
  [CredilioStepEnum.STORE_ATTRIBUTION]: MonitoringCode.CREDILIO_STORE_ATTRIBUTION,
  [CredilioStepEnum.FETCH_SBM_LEAD_SOURCE]: MonitoringCode.FETCH_SBM_LEAD_SOURCE,
  [CredilioStepEnum.UPDATE_DCB_APPLICATION_STATUS]: MonitoringCode.UPDATE_DCB_APPLICATION_STATUS,
  [CredilioStepEnum.CREATE_YESBANK_LEAD]: MonitoringCode.CREDILIO_CREATE_YESBANK_LEAD,
  [CredilioStepEnum.PINCODE_BASED_SERVICEABLE_LENDERS]: MonitoringCode.CREDILIO_PINCODE_BASED_SERVICEABLE_LENDERS,
  [CredilioStepEnum.VERIFY_PAN]: MonitoringCode.VERIFY_PAN,
  [CredilioStepEnum.ORGANIZATION_ATTRIBUTE_DETAILS]: MonitoringCode.CREDILIO_ORGANIZATION_ATTRIBUTE_DETAILS,
  [CredilioStepEnum.CREDILIO_SIGNZY_API]: MonitoringCode.CREDILIO_SIGNZY_API,
  [CredilioStepEnum.UPDATE_DCB_CREDIT_CARD_ID]: MonitoringCode.UPDATE_DCB_CREDIT_CARD_ID,
  [CredilioStepEnum.UPDATE_SPENSE_FD_AMOUNT]: MonitoringCode.UPDATE_SPENSE_FD_AMOUNT,
  [CredilioStepEnum.MARK_LEAD_EXPIRED]: MonitoringCode.MARK_LEAD_EXPIRED,
  [CredilioStepEnum.CREATE_IOB_LEAD]: MonitoringCode.CREDILIO_CREATE_IOB_LEAD,
  [CredilioStepEnum.UPDATE_IOB_APPLICATION_STATUS]: MonitoringCode.UPDATE_IOB_APPLICATION_STATUS,
  [CredilioStepEnum.UPDATE_CARD_ACTIVATION_DATE]: MonitoringCode.UPDATE_CARD_ACTIVATION_DATE,
  [CredilioStepEnum.CHECK_CREDILIO_LEAD_CARD_ISSUED_STATUS]: MonitoringCode.CHECK_CREDILIO_LEAD_CARD_ISSUED_STATUS,
};

class CredilioApiService {
  public getCredilioApiCode(code: CredilioStepEnum): MonitoringCode {
    return CredilioApiCodeMappings[code];
  }

  public async gePanDetails(
    customerRegistrationId: number,
    { pan }: { pan: string },
  ): Promise<GetPanDetailsResponseDataType> {
    const requestData = { pan };
    const step = CredilioStepEnum.PAN_DETAILS;
    try {
      const getPanDetailService = new GetPanDetailService();
      const getPanDetailResponse = await getPanDetailService.call(requestData);
      const response = getPanDetailResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerRegistrationId,
        step,
        request: requestData,
        response: response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: getPanDetailResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: getPanDetailResponse.responseTime,
        status: 'success',
      });

      return response as GetPanDetailsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerRegistrationId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async pincodeDetails(
    userId: Partial<{ customerId: number; customerRegistrationId: number }>,
    pincodes: number[],
    options?: { lenderId?: string; productId?: string },
  ): Promise<PincodeDetailsResponseDataType> {
    const requestData = { pincodes, ...options };
    const step = CredilioStepEnum.PINCODE_DETAILS;
    try {
      const pincodeDetailsService = new PincodeDetailService();
      const pincodeDetailsResponse = await pincodeDetailsService.call(requestData);
      const response = pincodeDetailsResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: requestData,
        response: response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: pincodeDetailsResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: pincodeDetailsResponse.responseTime,
        status: 'success',
      });

      return response as PincodeDetailsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async fetchCredilioCustomerProfile(
    customerRegistrationId: number,
    { pan }: { pan: string },
  ): Promise<FetchCustomerProfileResponseDataType> {
    const requestData = { pan };
    const step = CredilioStepEnum.CHECK_PAN;
    try {
      const fetchCustomerProfileService = new FetchCustomerProfileService();
      const fetchCustomerProfileResponse = await fetchCustomerProfileService.call(requestData);
      const response = fetchCustomerProfileResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerRegistrationId,
        step,
        request: requestData,
        response: response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: fetchCustomerProfileResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: fetchCustomerProfileResponse.responseTime,
        status: 'success',
      });

      return response as FetchCustomerProfileResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerRegistrationId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async getRecommendation(
    customerId: number,
    requestData: RecommendationRequestType,
  ): Promise<RecommendationResponseType> {
    const step = CredilioStepEnum.RECOMMENDATION;
    try {
      const recommendationService = new RecommendationService();
      const recommendationResponse = await recommendationService.call(requestData, HttpMethodEnum.POST);
      const response = recommendationResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: recommendationResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: recommendationResponse.responseTime,
        status: 'success',
      });

      return response as RecommendationResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async newCreditCardLead(customer: Customer, mobile: number): Promise<CreditCardLeadResponseType> {
    const request = {
      mobile,
      pan: customer.pan,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      pincode: customer.pincode,
      employmentType: customer.employmentType,
      netMonthlySalary: customer.netMonthlySalary,
      annualIncome: customer.annualIncome,
      isTermsAccepted: customer.isTermsAccepted,
      code: customer.code,
      utmOrgCode: customer.utmOrgCode,
    };
    const step = CredilioStepEnum.CREATE_LEAD;
    try {
      const creditCardLeadService = new CreditCardLeadService();
      const creditCardLeadResponse = await creditCardLeadService.call(request);
      const response = creditCardLeadResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request,
        response,
        requestRaw: JSON.stringify(request),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: creditCardLeadResponse.responseTime,
      });

      await CustomerTimeline.validateCreate({
        customerId: customer.id,
        status: TimelineStatusEnum.LEAD_CREATED,
        meta: { requestData: request, adminLeadDetailUrl: response.data?.adminLeadDetailUrl },
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: creditCardLeadResponse.responseTime,
        status: 'success',
      });

      return response as CreditCardLeadResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async createOrUpdateCredilioUser(
    customer: Customer,
    isFiltered: boolean,
    utmApplyFor?: string,
  ): Promise<NewUserResponseType> {
    await customer.load('mobile');
    const request: NewUserRequestType = {
      mobile: customer.mobile.mobile,
      pan: customer.pan,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      code: customer.code,
      isFiltered,
      utmApplyFor,
      utmOrgCode: customer.utmOrgCode,
      isSourceNovio: true,
    };
    const step = CredilioStepEnum.CREATE_USER;
    try {
      const newUserService = new NewUserService();
      const creditCardLeadResponse = await newUserService.call(request);
      const response = creditCardLeadResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request,
        response,
        requestRaw: JSON.stringify(request),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: creditCardLeadResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: creditCardLeadResponse.responseTime,
        status: 'success',
      });

      return response as NewUserResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async newUtmLead(customerId: number, leadDetails: UtmLeadRequestType): Promise<UtmLeadResponseType> {
    const step = CredilioStepEnum.CREATE_UTM_LEAD;
    try {
      const utmLeadService = new UtmLeadService();
      const utmLeadResponse = await utmLeadService.call(leadDetails);
      const response = utmLeadResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        response,
        requestRaw: JSON.stringify(leadDetails),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: utmLeadResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: utmLeadResponse.responseTime,
        status: 'success',
      });

      return response as UtmLeadResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        requestRaw: JSON.stringify(leadDetails),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async newSbmLead(customerId: number, leadDetails: SbmLeadRequestType): Promise<SbmLeadResponseType> {
    const step = CredilioStepEnum.CREATE_SBM_LEAD;
    try {
      const sbmLeadService = new SbmLeadService();
      const sbmLeadResponse = await sbmLeadService.call(leadDetails);
      const response = sbmLeadResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        response,
        requestRaw: JSON.stringify(leadDetails),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: sbmLeadResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: sbmLeadResponse.responseTime,
        status: 'success',
      });

      return response as SbmLeadResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step: CredilioStepEnum.CREATE_SBM_LEAD,
        request: leadDetails,
        requestRaw: JSON.stringify(leadDetails),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async newDcbLead(customerId: number, leadDetails: DcbLeadRequestType): Promise<DcbLeadResponseType> {
    const step = CredilioStepEnum.CREATE_DCB_LEAD;
    try {
      const dcbLeadService = new DcbLeadService();
      const dcbLeadResponse = await dcbLeadService.call(leadDetails);
      const response = dcbLeadResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        response,
        requestRaw: JSON.stringify(leadDetails),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: dcbLeadResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: dcbLeadResponse.responseTime,
        status: 'success',
      });

      return response as DcbLeadResponseType;
    } catch (error) {
      const errorDetails = error?.response?.data
        ? error?.response?.data
        : { message: Utils.collectionToString(error.messages || error.message || error) };

      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error: errorDetails });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step: CredilioStepEnum.CREATE_DCB_LEAD,
        request: leadDetails,
        requestRaw: JSON.stringify(leadDetails),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails,
      });

      return {
        success: false,
        message: errorDetails?.message || errorDetails,
      };
    }
  }

  public async newIobLead(customerId: number, leadDetails: IobLeadRequestType): Promise<IobLeadResponseType> {
    const step = CredilioStepEnum.CREATE_IOB_LEAD;
    try {
      const iobLeadService = new IobLeadService();
      const iobLeadResponse = await iobLeadService.call(leadDetails);
      const response = iobLeadResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        response,
        requestRaw: JSON.stringify(leadDetails),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: iobLeadResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: iobLeadResponse.responseTime,
        status: 'success',
      });

      return response as IobLeadResponseType;
    } catch (error) {
      const errorDetails = error?.response?.data
        ? error?.response?.data
        : { message: Utils.collectionToString(error.messages || error.message || error) };

      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error: errorDetails });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        requestRaw: JSON.stringify(leadDetails),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails,
      });

      return {
        success: false,
        message: errorDetails?.message || errorDetails,
      };
    }
  }

  public async updateIobApplicationStatus(
    customerId: number,
    applicationId: number,
    data: IobLeadUpdateRequestType,
  ): Promise<Record<string, unknown>> {
    const step = CredilioStepEnum.UPDATE_IOB_APPLICATION_STATUS;

    try {
      const updateIobStatusService = new UpdateIobStatusService();
      const updateIobStatusResponse = await updateIobStatusService.call({ applicationId, data }, HttpMethodEnum.POST);
      const response = updateIobStatusResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        response: response,
        requestRaw: JSON.stringify({ applicationId, data }),
        responseRaw: JSON.stringify(response),
        status: updateIobStatusResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: updateIobStatusResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: updateIobStatusResponse.responseTime,
        status: 'success',
      });

      return updateIobStatusResponse?.response;
    } catch (error) {
      const errorDetails = error?.response?.data
        ? error?.response?.data
        : { message: Utils.collectionToString(error.messages || error.message || error) };

      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error: errorDetails });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        requestRaw: JSON.stringify({ applicationId, data }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails,
      });

      return {
        success: false,
        message: error.message || 'Error in updating iob application status',
      };
    }
  }

  public async d2cResumeLink(
    customerId: number,
    requestData: D2cResumeLinkRequestType,
  ): Promise<D2cResumeLinkResponseType> {
    const step = CredilioStepEnum.D2C_RESUME_LINK;
    try {
      const d2cResumeLinkService = new D2cResumeLinkService();
      const d2cResumeLinkResponse = await d2cResumeLinkService.call(requestData);
      const response = d2cResumeLinkResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: d2cResumeLinkResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: d2cResumeLinkResponse.responseTime,
        status: 'success',
      });

      return response as D2cResumeLinkResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async fetchCustomerCreditCards(
    customerId: number,
    {
      pan,
      mobile,
    }: {
      pan?: string;
      mobile: number;
    },
  ): Promise<FetchCreditCardsResponseDataType> {
    const requestData = { pan, mobile };
    const step = CredilioStepEnum.FETCH_CREDIT_CARDS;
    try {
      const fetchCustomerCreditCardService = new FetchCustomerCreditCardService();
      const fetchCustomerCreditCardResponse = await fetchCustomerCreditCardService.call(requestData);
      const response = fetchCustomerCreditCardResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: fetchCustomerCreditCardResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: fetchCustomerCreditCardResponse.responseTime,
        status: 'success',
      });

      return response as FetchCreditCardsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async getCreditCardApplications(
    customerId: number,
    statusMappings: CustomerStatusSubStatusMapping[],
    mobile?: number,
    pan?: string,
    page?: number,
    limit?: number,
  ): Promise<CreditCardApplicationListResponseType> {
    const currentValues = await CustomerStatusSubStatusMappingService.getAllCreditCardCurrentValues(statusMappings);
    const requestData = { mobile, pan, currentValues, page, limit };
    const step = CredilioStepEnum.CREDIT_CARD_APPLICATION_LIST;
    try {
      const creditCardApplicationListApiService = new CreditCardApplicationListApiService();
      const creditCardApplicationListApiResponse = await creditCardApplicationListApiService.call(requestData);
      const response = creditCardApplicationListApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: creditCardApplicationListApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: creditCardApplicationListApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: creditCardApplicationListApiResponse.responseTime,
        status: 'success',
      });

      return creditCardApplicationListApiResponse?.response as CreditCardApplicationListResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async fetchCreditCardApplications(
    customerId: number,
    statusMappings: CustomerStatusSubStatusMapping[],
    mobile?: number,
    pan?: string,
  ): Promise<FetchCreditCardApplicationsResponseType> {
    const currentValues = await CustomerStatusSubStatusMappingService.getAllCreditCardCurrentValues(statusMappings);
    const requestData = { mobile, pan, currentValues };
    const step = CredilioStepEnum.FETCH_CREDIT_CARD_APPLICATIONS;
    try {
      const fetchCreditCardApplicationsApiService = new FetchCreditCardApplicationsApiService();
      const fetchCreditCardApplicationsApiResponse = await fetchCreditCardApplicationsApiService.call(requestData);
      const response = fetchCreditCardApplicationsApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: fetchCreditCardApplicationsApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: fetchCreditCardApplicationsApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: fetchCreditCardApplicationsApiResponse.responseTime,
        status: 'success',
      });

      return fetchCreditCardApplicationsApiResponse?.response as FetchCreditCardApplicationsResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async getCustomerHistory(customerId: number, pan: string): Promise<CustomerHistoryResponseType> {
    const requestData = { pan };
    const step = CredilioStepEnum.CUSTOMER_HISTORY;
    try {
      const customerHistoryApiService = new CustomerHistoryApiService();
      const customerHistoryApiResponse = await customerHistoryApiService.call(requestData);
      const response = customerHistoryApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: customerHistoryApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: customerHistoryApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: customerHistoryApiResponse.responseTime,
        status: 'success',
      });

      return customerHistoryApiResponse?.response as CustomerHistoryResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async getCreditCardMastersAndActiveLenders(
    customerId: number,
    dataToFetch: string[],
  ): Promise<RecommendationResponseType> {
    const step = CredilioStepEnum.CREDIT_CARD_MASTERS;
    try {
      const creditCardMasterApiService = new CreditCardMasterApiService();
      const creditCardMasterApiResponse = await creditCardMasterApiService.call(
        { list: dataToFetch },
        HttpMethodEnum.POST,
      );
      const response = creditCardMasterApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { dataToFetch },
        response,
        requestRaw: JSON.stringify(dataToFetch),
        responseRaw: JSON.stringify(response),
        status: creditCardMasterApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: creditCardMasterApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: creditCardMasterApiResponse.responseTime,
        status: 'success',
      });

      return creditCardMasterApiResponse?.response as RecommendationResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { dataToFetch },
        requestRaw: JSON.stringify(dataToFetch),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetching recommendation please try again in some time',
      };
    }
  }

  public async addRandomDelay(min = 500, max = 2000): Promise<void> {
    const delayInMs = Math.floor(Math.random() * (max - min + 1) + min);
    await Utils.delay(delayInMs);
  }

  public async credilioLeadCardIssuedStatus(leadIds: number[]): Promise<CredilioLeadCardIssuedStatusResponseType> {
    const step = CredilioStepEnum.CHECK_CREDILIO_LEAD_CARD_ISSUED_STATUS;
    try {
      const checkCardIssuedStatusSerivce = new CredilioLeadCardIssuedStatus();
      const checkCardIssuedStatusResponse = await checkCardIssuedStatusSerivce.call({ leadIds }, HttpMethodEnum.POST);
      const response = checkCardIssuedStatusResponse.response as CredilioLeadCardIssuedStatusResponseType;
      await CredilioRequestResponseLog.create({
        step,
        request: { leadIds },
        response: response,
        requestRaw: JSON.stringify({ leadIds }),
        responseRaw: JSON.stringify({ response }),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: checkCardIssuedStatusResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: checkCardIssuedStatusResponse.responseTime,
        status: 'success',
      });

      return checkCardIssuedStatusResponse.response as CredilioLeadCardIssuedStatusResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.create({
        step,
        request: { leadIds },
        requestRaw: JSON.stringify({ leadIds }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || "Error in fetching pending lead id's please try again in some time",
      };
    }
  }

  public async updateSbmApplicationStatus(
    customerId: number,
    applicationId: number,
    data: UpdateStatusRequestType['data'],
  ): Promise<RecommendationResponseType> {
    const step = CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS;
    try {
      if (data.current === CredilioGildStatusEnum.CARD_ISSUED) {
        await Utils.addRandomDelay(2000);
      }
      const creditCardMasterApiService = new UpdateStatusService();
      const creditCardMasterApiResponse = await creditCardMasterApiService.call(
        { applicationId, data },
        HttpMethodEnum.POST,
      );
      const response = creditCardMasterApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        response: response,
        requestRaw: JSON.stringify({ applicationId, data }),
        responseRaw: JSON.stringify(response),
        status: creditCardMasterApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: creditCardMasterApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: creditCardMasterApiResponse.responseTime,
        status: 'success',
      });

      return creditCardMasterApiResponse?.response as RecommendationResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        requestRaw: JSON.stringify({ applicationId, data }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetching recommendation please try again in some time',
      };
    }
  }

  public async generateToken(userId: number, customerId: number): Promise<GenerateTokenResponseDataType> {
    const request = { userId };
    const step = CredilioStepEnum.GENERATE_TOKEN;
    try {
      const generateTokenService = new GenerateTokenService();
      const generateTokenApiResponse = await generateTokenService.call(request, HttpMethodEnum.POST);
      const response = generateTokenApiResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        response: response,
        requestRaw: JSON.stringify(request),
        responseRaw: JSON.stringify(response),
        status: generateTokenApiResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: generateTokenApiResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: generateTokenApiResponse.responseTime,
        status: 'success',
      });

      return generateTokenApiResponse.response as GenerateTokenResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in generating token please try again in some time',
      };
    }
  }

  public async storeUtmDetails(
    customerId: number,
    request: StoreUtmDetailsRequestType,
  ): Promise<StoreUtmDetailsResponseDataType> {
    const step = CredilioStepEnum.STORE_ATTRIBUTION;
    try {
      const storeUtmDetailsService = new StoreUtmDetailsService();
      const storeUtmDetailsResponse = await storeUtmDetailsService.call(request, HttpMethodEnum.POST);
      const response = storeUtmDetailsResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        requestRaw: JSON.stringify(request),
        response,
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: storeUtmDetailsResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: storeUtmDetailsResponse.responseTime,
        status: 'success',
      });

      return response as StoreUtmDetailsResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in updating customer utm details',
      };
    }
  }

  public async getSbmCustomerLeadSourceType({
    customerLeadId,
    customerId,
  }: {
    customerLeadId: number;
    customerId: number;
  }): Promise<FetchCustomerLeadSourceResponseDataType> {
    const request = { customerLeadId };
    const step = CredilioStepEnum.FETCH_SBM_LEAD_SOURCE;
    try {
      const customerLeadSource = new FetchCustomerLeadSourceType();
      const customerLeadSourceResponse = await customerLeadSource.call(request, HttpMethodEnum.POST);
      const response = customerLeadSourceResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        response: response,
        requestRaw: JSON.stringify(request),
        responseRaw: JSON.stringify(response),
        status: customerLeadSourceResponse.response.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: customerLeadSourceResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: customerLeadSourceResponse.responseTime,
        status: 'success',
      });

      return customerLeadSourceResponse.response as FetchCustomerLeadSourceResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetch sbm customer lead source please try again in some time',
      };
    }
  }

  public async updateDcbApplicationStatus(
    customerId: number,
    applicationId: number,
    data: UpdateDcbStatusRequestType['data'],
  ): Promise<Record<string, unknown>> {
    const step = CredilioStepEnum.UPDATE_DCB_APPLICATION_STATUS;
    try {
      if (data.current === DcbCustomerStatusEnum.CARD_ISSUED) {
        await Utils.addRandomDelay(2000);
      }
      const updateDcbStatusService = new UpdateDcbStatusService();
      const updateDcbStatusResponse = await updateDcbStatusService.call({ applicationId, data }, HttpMethodEnum.POST);
      const response = updateDcbStatusResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        response: response,
        requestRaw: JSON.stringify({ applicationId, data }),
        responseRaw: JSON.stringify(response),
        status: updateDcbStatusResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: updateDcbStatusResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: updateDcbStatusResponse.responseTime,
        status: 'success',
      });

      return updateDcbStatusResponse?.response;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { applicationId, data },
        requestRaw: JSON.stringify({ applicationId, data }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetching recommendation please try again in some time',
      };
    }
  }

  public async updateSpenseFdAmount(
    customerId: number,
    leadId: number,
    fdAmount: number,
  ): Promise<Record<string, unknown>> {
    const step = CredilioStepEnum.UPDATE_SPENSE_FD_AMOUNT;
    try {
      const updateFdAmountService = new UpdateFdAmountService();
      const updateFdAmountResponse = await updateFdAmountService.call(
        { applicationId: leadId, fdAmount },
        HttpMethodEnum.POST,
      );
      const response = updateFdAmountResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, fdAmount },
        response: response,
        requestRaw: JSON.stringify({ leadId, fdAmount }),
        responseRaw: JSON.stringify(response),
        status: updateFdAmountResponse.response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: updateFdAmountResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: updateFdAmountResponse.responseTime,
        status: 'success',
      });

      return updateFdAmountResponse?.response;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, fdAmount },
        requestRaw: JSON.stringify({ leadId, fdAmount }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetching recommendation please try again in some time',
      };
    }
  }

  public async updateSBMAndDCBCardActivationDate(
    customerId: number,
    leadId: number,
    activationDate: Date,
  ): Promise<Record<string, unknown>> {
    const step = CredilioStepEnum.UPDATE_CARD_ACTIVATION_DATE;
    try {
      const updateCardActivationDateService = new UpdateCardActivationDateService();
      const updateCardActivationDateResponse = await updateCardActivationDateService.call(
        { leadId, cardActivationDate: activationDate },
        HttpMethodEnum.POST,
      );
      const response = updateCardActivationDateResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, cardActivationDate: activationDate },
        response: response,
        requestRaw: JSON.stringify({ leadId, cardActivationDate: activationDate }),
        responseRaw: JSON.stringify(response),
        status: updateCardActivationDateResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: updateCardActivationDateResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: updateCardActivationDateResponse.responseTime,
        status: updateCardActivationDateResponse.response?.success ? 'success' : 'error',
      });

      return updateCardActivationDateResponse?.response;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, cardActivationDate: activationDate },
        requestRaw: JSON.stringify({ leadId, cardActivationDate: activationDate }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in updating card activation date please try again in some time',
      };
    }
  }

  public async updateDcbCreditCard(
    customerId: number,
    leadId: number,
    data: UpdateDcbCreditCardRequestType['data'],
  ): Promise<Record<string, unknown>> {
    const step = CredilioStepEnum.UPDATE_DCB_CREDIT_CARD_ID;
    try {
      const updateDcbCreditCardService = new UpdateDcbCreditCardService();
      const updateDcbCreditCardResponse = await updateDcbCreditCardService.call({ leadId, data }, HttpMethodEnum.POST);
      const response = updateDcbCreditCardResponse.response;
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, data },
        response: response,
        requestRaw: JSON.stringify({ leadId, data }),
        responseRaw: JSON.stringify(response),
        status: updateDcbCreditCardResponse.response?.success
          ? CredilioApiStatusEnum.SUCCESS
          : CredilioApiStatusEnum.FAILED,
        responseTime: updateDcbCreditCardResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: updateDcbCreditCardResponse.responseTime,
        status: 'success',
      });

      return updateDcbCreditCardResponse?.response;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: { leadId, data },
        requestRaw: JSON.stringify({ leadId, data }),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message || 'Error in fetching recommendation please try again in some time',
      };
    }
  }

  public async createYesBankLead(
    customerId: number,
    leadDetails: YesBankLeadRequestType,
  ): Promise<YesBankLeadResponseType> {
    const step = CredilioStepEnum.CREATE_YESBANK_LEAD;

    try {
      const yesBankLeadService = new YesBankLeadService();
      const yesBankLeadResponse = await yesBankLeadService.call(leadDetails);
      const response = yesBankLeadResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        response,
        requestRaw: JSON.stringify(leadDetails),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: yesBankLeadResponse.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: yesBankLeadResponse.responseTime,
        status: 'success',
      });

      return response as YesBankLeadResponseType;
    } catch (error) {
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        status: 'error',
        error,
      });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: leadDetails,
        requestRaw: JSON.stringify(leadDetails),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async pincodeBasedServiceableLenders(
    userId: Partial<{ customerId: number; customerRegistrationId: number }>,
    pincode: number,
  ): Promise<PincodeServiceableLendersResponseDataType> {
    const requestData = { pincode };
    const step = CredilioStepEnum.PINCODE_BASED_SERVICEABLE_LENDERS;
    try {
      const serviceableLenderService = new GetPincodeBasedServiceableLenders();
      const result = await serviceableLenderService.call(requestData);
      const response = result.response;

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: requestData,
        response: response,
        requestRaw: JSON.stringify(requestData),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: result.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: result.responseTime,
        status: 'success',
      });

      return response as PincodeServiceableLendersResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: requestData,
        requestRaw: JSON.stringify(requestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async verifyPan(
    userId: Partial<{ customerId: number; customerRegistrationId: number }>,
    data: VerifyPanRequestType,
  ): Promise<VerifyPanResponseType> {
    const step = CredilioStepEnum.VERIFY_PAN;
    try {
      const verifyPanService = new VerifyPan();
      const result = await verifyPanService.call(data);
      const response = result.response;

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: data,
        response: response,
        requestRaw: JSON.stringify(data),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: result.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: result.responseTime,
        status: 'success',
      });

      return response as VerifyPanResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        ...userId,
        step,
        request: data,
        requestRaw: JSON.stringify(data),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async getOrganizationDetails(
    customerId: number,
    orgRequestData: GetOrganizationRequestDataType,
  ): Promise<GetOrganizationResponseDataType> {
    const step = CredilioStepEnum.ORGANIZATION_ATTRIBUTE_DETAILS;
    try {
      const organizationAttributeService = new GetOrganizationAttributeService();
      const result = await organizationAttributeService.call(orgRequestData);
      const response = result.response;

      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: result.responseTime,
        status: 'success',
      });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: orgRequestData,
        response: response,
        requestRaw: JSON.stringify(orgRequestData),
        responseRaw: JSON.stringify(response),
        status: result.response.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
      });

      return response as GetOrganizationResponseDataType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: orgRequestData,
        requestRaw: JSON.stringify(orgRequestData),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async validatePanDetail(
    customerId: number,
    data: SignzyRequestDataType,
  ): Promise<{ status: CredilioApiStatusEnum; response?: SignzySuccessResponseType }> {
    const step = CredilioStepEnum.CREDILIO_SIGNZY_API;
    try {
      const signzy = new SignzyApiService();
      const signzyResponse = await signzy.call(data, HttpMethodEnum.POST);
      const response = signzyResponse?.response;

      const status = response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: data,
        response: response,
        requestRaw: JSON.stringify(data),
        responseRaw: JSON.stringify(response),
        status,
        responseTime: signzyResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: signzyResponse.responseTime,
        status: 'success',
      });

      return { status, response: response?.data };
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request: data,
        requestRaw: JSON.stringify(data),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });
      return {
        status: CredilioApiStatusEnum.FAILED,
      };
    }
  }

  public async markLeadExpired(customerId: number, leadId: number): Promise<MarkLeadExpiredResponseType> {
    const step = CredilioStepEnum.MARK_LEAD_EXPIRED;
    const request = { leadId };
    try {
      const markLeadExpiredService = new MarkLeadExpiredService();
      const markLeadExpiredResponse = await markLeadExpiredService.call(request, HttpMethodEnum.POST);
      const response = markLeadExpiredResponse.response;

      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        response,
        requestRaw: JSON.stringify(request),
        responseRaw: JSON.stringify(response),
        status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
        responseTime: markLeadExpiredResponse.responseTime,
      });
      MonitoringService.logMetric({
        code: this.getCredilioApiCode(step),
        responseTime: markLeadExpiredResponse.responseTime,
        status: 'success',
      });

      return response as MarkLeadExpiredResponseType;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getCredilioApiCode(step), status: 'error', error });
      await CredilioRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        requestRaw: JSON.stringify(request),
        status: CredilioApiStatusEnum.FAILED,
        errorDetails: error,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }
}

export default new CredilioApiService();
