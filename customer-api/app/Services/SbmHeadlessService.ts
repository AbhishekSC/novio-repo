import CredilioApiService from 'App/Libraries/CredilioApi';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerService from 'App/Services/CustomerService';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { SbmHeadlessConsentsAndOffers, SbmHeadlessContentByKeyType } from 'Contracts/constants/SbmHeadless';
import { SbmHeadlessContentKeyEnum, SbmHeadlessScreenEnum } from 'Contracts/enums/SbmHeadless';
import {
  SbmHeadlessEmailVerificationDataType,
  SbmHeadlessGetDataResponseType,
  SbmHeadlessPanScreenDataType,
  SbmHeadlessPersonalInfoScreenDataType,
  SbmHeadlessPersonalInfoScreenUpdateResponseType,
  SbmHeadlessUpdateDataByScreenType,
  SbmHeadlessUpdateDataPayloadType,
  SbmHeadlessUpdateDataResponseType,
} from 'Contracts/types/SbmHeadless';
import { DateTime } from 'luxon';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { SbmHeadlessEventNameEnum } from 'Contracts/enums/SbmHeadless';
import SbmHeadlessEventLog from 'App/Models/SbmHeadlessEventLog';
import Event from '@ioc:Adonis/Core/Event';
import { SuccessType } from '../../contracts/types/Core';
import { SbmPanFlowTypeEnum, SpenseModuleEnum } from '../../contracts/enums/SbmSpense';
import { EmailSourceEnum } from '../../contracts/enums/Customer';
import CustomerSpenseService, { CustomerGenerateTokenResponseType } from './CustomerSpenseService';
import SbmHeadlessKycService from './SbmHeadlessKycService';

export type SbmHeadlessPincodeServiceabilityResponse = {
  pincode?: number;
  city?: string;
  state?: string;
  shortState?: string;
};

export type SbmHeadlessTrackEventType = {
  customerId: number;
  eventName: SbmHeadlessEventNameEnum;
  eventProperties?: Record<string, unknown>;
};

class SbmHeadlessService {
  private async getCustomerWithSbmLead(authUser: Mobile): Promise<{
    customer: Customer;
    sbmLeadDetails: SbmCustomerDetail;
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await customer.load('customerSbmLeadDetails');
    if (!customer?.customerSbmLeadDetails) {
      throw new UnProcessableException('SBM lead details not found');
    }

    return {
      customer,
      sbmLeadDetails: customer.customerSbmLeadDetails,
    };
  }

  private async validateSbmEmailAvailability(email: string): Promise<void> {
    const existingSbmCustomer = await SbmCustomerDetail.findOneBy({ email });

    if (existingSbmCustomer) {
      throw new UnProcessableException('This email is already in use');
    }
  }

  public async getDataByScreen<T extends SbmHeadlessScreenEnum>(
    authUser: Mobile,
    screenName: T,
  ): Promise<SbmHeadlessGetDataResponseType<T>> {
    const { sbmLeadDetails } = await this.getCustomerWithSbmLead(authUser);
    if (!sbmLeadDetails) {
      throw new UnProcessableException('Cannot continue, You have not applied for SBM.');
    }

    switch (screenName) {
      case SbmHeadlessScreenEnum.PAN_SCREEN:
        return (await this.getPanScreenData(authUser)) as SbmHeadlessGetDataResponseType<T>;
      case SbmHeadlessScreenEnum.PERSONAL_INFO_SCREEN:
        return (await this.getPersonalInfoScreenData(authUser)) as SbmHeadlessGetDataResponseType<T>;
      case SbmHeadlessScreenEnum.SBM_VKYC_SCREEN:
        return SbmHeadlessKycService.getKycScreenData(sbmLeadDetails) as unknown as SbmHeadlessGetDataResponseType<T>;
      case SbmHeadlessScreenEnum.SBM_EMAIL_OTP_SCREEN:
        return this.canEditEmailBasisKycFlowType(sbmLeadDetails) as SbmHeadlessGetDataResponseType<T>;
        break;
      default:
        throw new UnProcessableException('Invalid screen name');
    }
  }

  public async updateDataByScreen<T extends keyof SbmHeadlessUpdateDataByScreenType>(
    authUser: Mobile,
    screenName: T,
    payload: SbmHeadlessUpdateDataPayloadType,
  ): Promise<SbmHeadlessUpdateDataResponseType<T>> {
    switch (screenName) {
      case SbmHeadlessScreenEnum.PERSONAL_INFO_SCREEN:
        return (await this.updatePersonalInfoScreenData(
          authUser,
          payload.email as string,
        )) as SbmHeadlessUpdateDataResponseType<T>;
      default:
        throw new UnProcessableException('Invalid screen name');
    }
  }

  private async getPanScreenData(authUser: Mobile): Promise<SbmHeadlessPanScreenDataType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const isPanVerified = !!customer.panVerificationSource;
    const canEdit = !isPanVerified;

    return {
      isPanVerified,
      prefill: {
        pan: customer.pan,
        birthDate: customer.birthDate ? (customer.birthDate as DateTime).toFormat('yyyy-MM-dd') : null,
        fullName: customer.fullName ?? null,
        canEditFullName: true,
        canEditPan: canEdit,
        canEditBirthDate: canEdit,
      },
    };
  }

  private async getPersonalInfoScreenData(authUser: Mobile): Promise<SbmHeadlessPersonalInfoScreenDataType> {
    const { sbmLeadDetails } = await this.getCustomerWithSbmLead(authUser);
    const { canEditEmail } = this.canEditEmailBasisKycFlowType(sbmLeadDetails);

    return {
      email: sbmLeadDetails?.email ?? null,
      canEditEmail,
    };
  }

  private async updatePersonalInfoScreenData(
    authUser: Mobile,
    email: string,
  ): Promise<SbmHeadlessPersonalInfoScreenUpdateResponseType> {
    const { sbmLeadDetails } = await this.getCustomerWithSbmLead(authUser);

    if (!sbmLeadDetails) {
      throw new UnProcessableException('SBM lead details not found');
    }

    await this.validateSbmEmailAvailability(email);
    await SbmCustomerDetail.validateUpdate(sbmLeadDetails.id, { email });
    return { success: true };
  }

  public async validatePincode(authUser: Mobile, pincode: number): Promise<SbmHeadlessPincodeServiceabilityResponse> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const pincodeDetailsResponse = await CredilioApiService.pincodeDetails({ customerId: customer.id }, [pincode], {
      lenderId: LenderEnum.CREDILIO_GILD,
      productId: ProductEnum.CREDIT_CARD,
    });
    if (!pincodeDetailsResponse.success || !pincodeDetailsResponse.data?.length) {
      throw new UnProcessableException('Pincode Not Serviceable');
    }
    const pincodeDetail = pincodeDetailsResponse.data[0];

    return {
      ...pincodeDetail,
    };
  }

  public getConsentsAndOffers(
    key?: SbmHeadlessContentKeyEnum,
  ): SbmHeadlessContentByKeyType | SbmHeadlessContentByKeyType[SbmHeadlessContentKeyEnum] {
    if (!key) {
      return SbmHeadlessConsentsAndOffers;
    }
    return SbmHeadlessConsentsAndOffers[key];
  }

  public async trackEvent(authUser: Mobile, eventData: Record<string, unknown>): Promise<SuccessType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmHeadlessEventLog = await SbmHeadlessEventLog.validateCreate({
      customerId: customer.id,
      eventName: SbmHeadlessEventNameEnum.SBM_HEADLESS_EVENT,
      eventData,
    });

    if (!(eventData.url as string)?.trim()) {
      return { success: false };
    }

    Event.emit('mixpanel:sbm_headless_event', {
      customerId: customer.id,
      step: MixPanelEventsEnum.SBM_HEADLESS_EVENT,
      eventData,
      sbmHeadlessEventLogId: sbmHeadlessEventLog.id,
    });

    Event.emit('clevertap:sbm_headless_event', {
      customerId: customer.id,
      step: CleverTapEventEnum.SBM_HEADLESS_EVENT,
      eventData,
      sbmHeadlessEventLogId: sbmHeadlessEventLog.id,
    });

    return { success: true };
  }

  public async generateToken(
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
    await customer.load('customerSbmLeadDetails');
    const sbmLeadDetails = customer.customerSbmLeadDetails;

    if (!email) {
      email = sbmLeadDetails?.email as string;
    }
    if (!emailSource) {
      emailSource = sbmLeadDetails?.meta?.emailSource as EmailSourceEnum;
    }
    return CustomerSpenseService.generateToken(
      authUser,
      customer,
      sbmLeadDetails,
      {
        termsAndCondition,
        email,
        moduleType,
        emailSource,
        fdAmount,
      },
      ip,
    );
  }

  public canEditEmailBasisKycFlowType(sbmLeadDetails: SbmCustomerDetail): SbmHeadlessEmailVerificationDataType {
    let flowType = SbmPanFlowTypeEnum.FLOW_ONE;
    if (sbmLeadDetails.meta?.flowType) {
      flowType = sbmLeadDetails.meta?.flowType;
    }

    return {
      canEditEmail: flowType !== SbmPanFlowTypeEnum.FLOW_THREE,
    };
  }
}

export default new SbmHeadlessService();
