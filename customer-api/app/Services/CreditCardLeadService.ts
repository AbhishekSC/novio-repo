import { PincodeDetailsType } from 'App/Libraries/CredilioApi/PincodeDetails';
import CredilioApiService from 'App/Libraries/CredilioApi';
import { ValidationException } from '@ioc:Adonis/Core/Validator';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import { CreditCardLeadRequestType } from 'App/Libraries/CredilioApi/CreditCardLead';
import OtpService from './OtpService';
import { OtpType } from 'Contracts/enums/Otp';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import CredilioRequestResponseLogService from './CredilioRequestResponseLogService';
import { CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { NewUserResponseDataType } from 'App/Libraries/CredilioApi/CreditCardLead/User';
import { SbmLeadRequestType, SbmLeadResponseType } from 'App/Libraries/CredilioApi/SbmLead';
import RecommendationService from './RecommendationService';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import CustomerService from './CustomerService';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import { RblNovioMarkCardIssuedRequestPayloadType } from 'Contracts/types/CreditCard';
import { CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum, DcbCustomerSubStatusEnum } from 'Contracts/enums/DcbSpense';
import { DcbLeadRequestType, DcbLeadResponseType } from 'App/Libraries/DcbSpense/contract/types';
import { YesBankLeadRequestType, YesBankLeadResponseType } from 'App/Libraries/CredilioApi/YesBankLead';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import { LenderEnum } from 'Contracts/enums/Lender';
import AppsFlyerAttributionHistory from 'App/Models/AppsFlyerAttributionHistory';
import { DateTime } from 'luxon';
import ReferralHistory from 'App/Models/ReferralHistory';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { IobLeadRequestType, IobLeadResponseType, IobLeadUpdateRequestType } from 'Contracts/types/Iob';
import { IobSubStatusDisplayMapping } from 'Contracts/constants/Iob';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { LeadAttributionType } from 'Contracts/types/Customer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export class CreditCardLeadService {
  public async getPincodeSuggestions(user: Mobile): Promise<number[]> {
    const customerId = user.customerId;
    const bureauReport = await BureauReport.findOneBy({ customerId });

    let pincodes = bureauReport?.report?.addresses?.map((address) => Number(address?.pincode)) ?? [];

    pincodes = [...new Set(pincodes)];

    return pincodes;
  }

  public async validatePincode(user: Mobile, pincode: number): Promise<PincodeDetailsType> {
    const pincodeDetailsResponse = await CredilioApiService.pincodeDetails({ customerId: user.customerId }, [pincode]);

    if (!pincodeDetailsResponse.success) {
      throw new ValidationException(false, {
        pincode: ['Enter a valid Pincode'],
      });
    }

    return pincodeDetailsResponse.data?.[0] as PincodeDetailsType;
  }

  public async newLead(
    customerMobile: Mobile,
    payload: CreditCardLeadRequestType,
  ): Promise<{ redirectUrl: string } | null> {
    const customer = await Customer.findOneBy({ id: customerMobile.customerId });

    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    payload = Object.assign({}, payload, { isTermsAccepted: true });
    await Customer.validateUpdate(customer.id, payload);

    await customer.refresh();

    const newCreditCardLeadResponse = await CredilioApiService.newCreditCardLead(customer, customerMobile.mobile);
    if (!newCreditCardLeadResponse?.data) {
      throw new UnProcessableException(
        newCreditCardLeadResponse?.message || 'Something went wrong. Please try after sometime.',
      );
    }

    return newCreditCardLeadResponse?.data;
  }

  public async newUtmLead(customerMobile: Mobile, creditCardMasterId: string): Promise<{ success: boolean }> {
    const customer = await Customer.findOneBy({ id: customerMobile.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    const requestData = {
      mobile: customerMobile.mobile,
      pan: customer.pan,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      creditCardMasterId,
      pincode: customer.pincode,
      employmentType: customer.employmentType,
      netMonthlySalary: customer.netMonthlySalary,
      annualIncome: customer.annualIncome,
      code: customer.code,
      utmOrgCode: customer.utmOrgCode,
      isTermsAccepted: true,
    };

    const newUtmLeadResponse = await CredilioApiService.newUtmLead(customer.id, requestData);
    if (!newUtmLeadResponse?.success) {
      throw new UnProcessableException(
        newUtmLeadResponse?.message || 'Something went wrong. Please try after sometime.',
      );
    }

    await CustomerTimeline.validateCreate({
      customerId: customer.id,
      status: TimelineStatusEnum.UTM_LEAD_CREATED,
    });

    return { success: true };
  }

  public async newSbmLead(
    customer: Customer,
    subStatus: CredilioGildSubStatusEnum,
    email: string,
    isSbmVisaUser?: boolean,
    sbmVersion?: string,
  ): Promise<
    SbmLeadResponseType & {
      attributionSource?: AttributionSourceEnum;
      attributionSnapshot?: LeadAttributionType;
    }
  > {
    let organizationCode;
    let utmSource;
    let utmCampaign;
    let referrer;
    let utm;
    let attributionSource;
    let attributionSnapshot: LeadAttributionType | undefined;
    if (!isSbmVisaUser) {
      attributionSnapshot = await this.resolveAttribution(customer);
      ({ organizationCode, utmSource, utmCampaign, referrer, utm, attributionSource } = attributionSnapshot);
    }

    let netMonthlySalary = customer.netMonthlySalary;
    let annualIncome = customer.annualIncome;
    if (customer.employmentType === CustomerEmploymentTypeEnum.SALARIED) {
      netMonthlySalary = netMonthlySalary ?? 0;
    } else if (customer.employmentType !== CustomerEmploymentTypeEnum.NOT_WORKING) {
      annualIncome = annualIncome ?? 0;
    }

    const eventStatusSubStatus = await EventStatusSubStatusMapping.findOneBy({
      lenderId: LenderEnum.CREDILIO_GILD,
      subStatus,
    });
    const requestData: SbmLeadRequestType = {
      mobile: customer.mobile.mobile,
      pan: customer.pan,
      pincode: customer.pincode,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      code: customer.code,
      employmentType: customer.employmentType,
      netMonthlySalary,
      annualIncome,
      subStatus:
        subStatus === CredilioGildSubStatusEnum.VISA_MIGRATION_TO_START
          ? 'Visa Migration To Start'
          : eventStatusSubStatus?.displaySubStatus || subStatus,
      referrer,
      utmSource,
      utmCampaign,
      utmMeta: utm,
      organizationCode,
      email,
      sbmVersion,
      isSbmVisaMigrationUser: isSbmVisaUser ?? false,
    };

    const newSbmLeadResponse = await CredilioApiService.newSbmLead(customer.id, requestData);

    if (!newSbmLeadResponse.success || !newSbmLeadResponse.data) {
      throw new UnProcessableException(
        newSbmLeadResponse?.message || 'Something went wrong. Please try after sometime.',
      );
    }

    return {
      success: true,
      data: newSbmLeadResponse.data,
      attributionSource,
      attributionSnapshot,
    };
  }

  public async newDcbLead(data: {
    customer: Customer;
    subStatus: DcbCustomerSubStatusEnum;
    email: string;
    status: DcbCustomerStatusEnum;
    creditCardVariant?: SecuredCreditCardVariantEnum;
  }): Promise<DcbLeadResponseType & { attributionSnapshot?: LeadAttributionType }> {
    const { customer, subStatus, email, status, creditCardVariant } = data;
    const attributionSnapshot = await this.resolveAttribution(customer);
    const { organizationCode, utmSource, utmCampaign, referrer, utm } = attributionSnapshot;
    const dcbEventDisplayStatus = await EventStatusSubStatusMapping.query()
      .where(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.DCB_NOVIO)
      .andWhere(EventStatusSubStatusMapping.columnName('status'), status)
      .if(subStatus, (query) => {
        query.andWhere(EventStatusSubStatusMapping.columnName('subStatus'), subStatus || '');
      })
      .first();

    const requestData: DcbLeadRequestType = {
      mobile: customer.mobile.mobile,
      pan: customer.pan,
      pincode: customer.pincode,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      code: customer.code,
      employmentType: customer.employmentType,
      netMonthlySalary: customer.netMonthlySalary,
      annualIncome: customer.annualIncome,
      subStatus: dcbEventDisplayStatus?.displaySubStatus || subStatus,
      referrer,
      utmSource,
      utmCampaign,
      utmMeta: utm,
      organizationCode,
      email,
      status,
      creditCardVariant,
    };

    const newDcbLeadResponse = await CredilioApiService.newDcbLead(customer.id, requestData);

    if (!newDcbLeadResponse.success || !newDcbLeadResponse.data) {
      throw new UnProcessableException('An error occured, Please add your correct info and try again.');
    }

    return {
      success: true,
      data: newDcbLeadResponse.data,
      attributionSnapshot,
    };
  }

  public async newIobLead(data: {
    customer: Customer;
    status: IobStatusEnum;
    subStatus: IobSubStatusEnum;
    creditCardVariant: SecuredCreditCardVariantEnum;
  }): Promise<IobLeadResponseType & { attributionSnapshot?: LeadAttributionType }> {
    const { customer, status, subStatus, creditCardVariant } = data;
    const attributionSnapshot = await this.resolveAttribution(customer);
    const { organizationCode, utmSource, utmCampaign, referrer, utm } = attributionSnapshot;

    const requestData: IobLeadRequestType = {
      mobile: customer.mobile.mobile,
      pan: customer.pan,
      pincode: customer.pincode,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      code: customer.code,
      status,
      subStatus: IobSubStatusDisplayMapping[subStatus] as string,
      referrer,
      utmSource,
      utmCampaign,
      utmMeta: utm,
      organizationCode,
      creditCardVariant,
    };

    const response = await CredilioApiService.newIobLead(customer.id, requestData);

    if (!response.success || !response.data || !response.data.leadId) {
      throw new UnProcessableException('An error occured, Please add your correct info and try again.');
    }

    return {
      success: true,
      data: response.data,
      attributionSnapshot,
    };
  }

  public async updateIobApplicationStatus(
    customerId: number,
    applicationId: number,
    data: IobLeadUpdateRequestType,
  ): Promise<{ success: boolean }> {
    if (data.subStatus) {
      data.subStatus = IobSubStatusDisplayMapping[data.subStatus as IobSubStatusEnum];
    }

    const response = await CredilioApiService.updateIobApplicationStatus(customerId, applicationId, data);

    if (!response.success) {
      throw new UnProcessableException('Something went wrong. Please try after sometime.');
    }

    return {
      success: true,
    };
  }

  public async requestOtp(userMobile: Mobile, mobile: number): Promise<{ otp: number | null }> {
    const stringifiedCreateLeadResponse = await CredilioRequestResponseLogService.getLatestLogByStep(
      userMobile.customerId,
      CredilioStepEnum.CREATE_LEAD,
    );
    const createLeadResponse = JSON.parse(stringifiedCreateLeadResponse?.response || '{}');

    if (createLeadResponse?.data?.existingMobile !== mobile) {
      throw new UnProcessableException(`Mobile doesn't match. Check and retry.`);
    }

    const { otp } = await OtpService.new({ mobile }, OtpType.MOBILE_VERIFICATION);

    const options = { mobile, otp };
    Event.emit('customer:registration_otp', options);

    return {
      otp: Utils.canSendOtpInResponse(mobile) ? otp : null,
    };
  }

  public async verifyOtp(
    existingMobile: number,
    otp: number,
    customerMobile: Mobile,
  ): Promise<{ redirectUrl: string }> {
    const isValidOtp = await OtpService.verify({ mobile: existingMobile }, otp, OtpType.MOBILE_VERIFICATION);
    if (!isValidOtp) {
      throw new UnProcessableException('Invalid OTP');
    }

    const customer = await Customer.findOneBy({ id: customerMobile.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    const newCreditCardLeadResponse = await CredilioApiService.newCreditCardLead(customer, existingMobile);
    if (!newCreditCardLeadResponse?.data) {
      throw new UnProcessableException(
        newCreditCardLeadResponse?.message || 'Something went wrong. Please try after sometime.',
      );
    }

    return newCreditCardLeadResponse?.data;
  }

  public async createOrUpdateCredilioUser(
    customerMobile: Mobile,
    isFiltered: boolean,
    utmApplyFor?: string,
  ): Promise<NewUserResponseDataType> {
    const customer = await Customer.findOneBy({ id: customerMobile.customerId });

    if (!customer) {
      throw new UnProcessableException('Customer not found.');
    }

    const response = await CredilioApiService.createOrUpdateCredilioUser(customer, isFiltered, utmApplyFor);

    if (!response?.data) {
      throw new UnProcessableException(response?.message || 'Something went wrong. Please try after sometime.');
    }

    await RecommendationService.removeCustomerRecommendation(customer.id, ProductEnum.CREDIT_CARD);

    return response.data;
  }

  public async handleRblNovioMarkCardIssued(
    payload: RblNovioMarkCardIssuedRequestPayloadType,
  ): Promise<{ success: boolean }> {
    try {
      const customer = await CustomerService.getCustomerByMobile(payload.mobile);
      let unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(payload.mobile);

      if (!customer && !unregisteredCustomer) {
        unregisteredCustomer = await UnregisteredCustomer.validateCreate({
          mobile: payload.mobile,
          rblNovioLeadStatus: payload.status,
        });
      } else if (customer) {
        await Customer.validateUpdate(customer.id, { rblNovioLeadStatus: payload.status });
      } else if (unregisteredCustomer) {
        await UnregisteredCustomer.validateUpdate(unregisteredCustomer.id, { rblNovioLeadStatus: payload.status });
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

  public async createYesBankLead(
    customer: Customer,
  ): Promise<YesBankLeadResponseType & { attributionSnapshot?: LeadAttributionType }> {
    const attributionSnapshot = await this.resolveAttribution(customer);
    const { organizationCode, utmSource, utmCampaign, referrer, utm } = attributionSnapshot;

    const requestData: YesBankLeadRequestType = {
      mobile: customer.mobile?.mobile,
      pan: customer.pan,
      pincode: customer.pincode,
      fullName: customer.fullName,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      code: customer.code,
      employmentType: customer.employmentType,
      netMonthlySalary: customer.netMonthlySalary,
      annualIncome: customer.annualIncome,
      referrer,
      utmSource,
      utmCampaign,
      utmMeta: utm,
      organizationCode,
    };

    const yesBankLeadResponse = await CredilioApiService.createYesBankLead(customer.id, requestData);

    return {
      ...yesBankLeadResponse,
      attributionSnapshot,
    };
  }

  private async resolveAttribution(customer: Customer): Promise<LeadAttributionType> {
    const last30DaysStart = DateTime.now().minus({ days: 30 }).toJSDate();

    const appsFlyerAttribution = await AppsFlyerAttributionHistory.query()
      .where('customerId', customer.id)
      .where('assignmentDate', '>=', last30DaysStart)
      .orderBy('assignmentDate', 'asc')
      .first();

    let referralHistory: ReferralHistory | null = null;

    if (customer.referrerCode) {
      const referrerCustomer = await Customer.findBy('referralCode', customer.referrerCode);
      if (referrerCustomer) {
        referralHistory = await ReferralHistory.query()
          .where({ referrerId: referrerCustomer.id, refereeId: customer.id })
          .andWhere('createdAt', '>=', last30DaysStart)
          .orderBy('createdAt', 'asc')
          .first();
      }
    }

    if (!referralHistory) {
      referralHistory = await ReferralHistory.query()
        .where({ refereeId: customer.id })
        .andWhere('createdAt', '>=', last30DaysStart)
        .orderBy('createdAt', 'asc')
        .first();
    }

    let useReferral = !!referralHistory;
    if (referralHistory && appsFlyerAttribution) {
      const assignmentDate = DateTime.fromJSDate(appsFlyerAttribution.assignmentDate as unknown as Date);
      useReferral = referralHistory.createdAt < assignmentDate;
    }

    if (useReferral && !customer.referrerCode && referralHistory) {
      const referrerCustomer = await Customer.find(referralHistory.referrerId);
      if (referrerCustomer?.referralCode) {
        await Customer.validateUpdate(customer.id, { referrerCode: referrerCustomer.referralCode });
        customer.referrerCode = referrerCustomer.referralCode;
      }
    }

    if (useReferral) {
      return {
        organizationCode: Utils.REFER_AND_EARN_ORGANIZATION_CODE,
        attributionSource: AttributionSourceEnum.REFER_EARN,
        assignmentDate: DateTime.now().toISO(),
      };
    }

    return {
      organizationCode:
        Utils.extractOrganizationCode(appsFlyerAttribution?.utmCampaign || '') ??
        Utils.extractOrganizationCode(appsFlyerAttribution?.utmSource || ''),
      utmSource: appsFlyerAttribution?.utmSource,
      utmCampaign: appsFlyerAttribution?.utmCampaign,
      referrer: appsFlyerAttribution?.referrer,
      utm: customer.meta?.utm ?? {},
      attributionSource: AttributionSourceEnum.APPS_FLYER,
      assignmentDate: DateTime.now().toISO(),
    };
  }

  public async updateLeadTrackingMeta(
    lender: 'sbm' | 'dcb' | 'yesbank' | 'iob',
    customerId: number,
    leadResponse: Record<string, unknown>,
  ): Promise<void> {
    try {
      const leadTrackingData: Record<string, unknown> = {};

      // Extract common Credilio lead tracking fields
      if (leadResponse.leadDate) {
        leadTrackingData.leadDate = leadResponse.leadDate as string;
      }
      if (leadResponse.advisorCode) {
        leadTrackingData.advisorCode = leadResponse.advisorCode as string;
      }
      if (leadResponse.assignedAdvisor) {
        leadTrackingData.assignedAdvisor = leadResponse.assignedAdvisor as string;
      }
      if (leadResponse.organizationCode) {
        leadTrackingData.organizationCode = leadResponse.organizationCode as string;
      }
      if (leadResponse.organizationName) {
        leadTrackingData.organizationName = leadResponse.organizationName as string;
      }
      if (leadResponse.currentRelationshipManagerName) {
        leadTrackingData.currentRelationshipManagerName = leadResponse.currentRelationshipManagerName as string;
      }
      if (leadResponse.regionalSalesManagerName) {
        leadTrackingData.regionalSalesManagerName = leadResponse.regionalSalesManagerName as string;
      }
      if (leadResponse.channelName) {
        leadTrackingData.channelName = leadResponse.channelName as string;
      }
      if (leadResponse.submitDate) {
        leadTrackingData.submitDate = leadResponse.submitDate as string;
      }

      // YesBank specific fields
      if (lender === 'yesbank') {
        if (leadResponse.cardIssuedDate) {
          leadTrackingData.cardIssuedDate = leadResponse.cardIssuedDate as string;
        }
      }

      // Only update if we have tracking data
      if (Object.keys(leadTrackingData).length === 0) {
        return;
      }

      // Update the appropriate lender customer detail meta
      if (lender === 'sbm') {
        const sbmDetail = await SbmCustomerDetail.findOneBy({ customerId });
        if (sbmDetail) {
          const meta = Object.assign({}, sbmDetail.meta || {}, leadTrackingData);
          await SbmCustomerDetail.validateUpdate(sbmDetail.id, { meta });
          this.emitLeadSourceTrackingEvents(lender, customerId, leadResponse);
        }
      } else if (lender === 'dcb') {
        const dcbDetail = await DcbCustomerDetail.findOneBy({ customerId });
        if (dcbDetail) {
          const meta = Object.assign({}, dcbDetail.meta || {}, leadTrackingData);
          await DcbCustomerDetail.validateUpdate(dcbDetail.id, { meta });
          this.emitLeadSourceTrackingEvents(lender, customerId, leadResponse);
        }
      } else if (lender === 'yesbank') {
        const yesBankDetail = await YesBankCustomerDetail.findOneBy({ customerId });
        if (yesBankDetail) {
          const meta = Object.assign({}, yesBankDetail.meta || {}, leadTrackingData);
          await YesBankCustomerDetail.validateUpdate(yesBankDetail.id, { meta });
          this.emitLeadSourceTrackingEvents(lender, customerId, leadResponse);
        }
      } else if (lender === 'iob') {
        const iobDetail = await IobCustomerDetail.findOneBy({ customerId });
        if (iobDetail) {
          const meta = Object.assign({}, iobDetail.meta || {}, leadTrackingData);
          await IobCustomerDetail.validateUpdate(iobDetail.id, { meta });

          await IobCustomerDetailsNovio.validateUpdate(iobDetail.id, {
            meta: IobHelper.buildNovioMeta(meta),
          });
          this.emitLeadSourceTrackingEvents(lender, customerId, leadResponse);
        }
      }
    } catch (error) {
      // Log error but don't throw - lead tracking is supplementary data
      console.error('Error updating lead tracking meta:', error);
    }
  }

  /**
   * Triggers the CleverTap and MixPanel "lead source" profile-update events for the given lender.
   * DCB and DCB-Spense share the same customer-detail model, so the 'dcb' lender reuses the
   * DCB_SPENSE_LEAD_SOURCE step, matching every existing DCB-Spense call site.
   */
  private emitLeadSourceTrackingEvents(
    lender: 'sbm' | 'dcb' | 'yesbank' | 'iob',
    customerId: number,
    leadResponse: Record<string, unknown>,
  ): void {
    const customerLeadData = {
      customerId,
      sourceType: leadResponse.sourceType as CustomerLeadSourceTypeEnum,
      organizationName: (leadResponse.organizationName as string) ?? '',
      channelName: (leadResponse.channelName as string) ?? '',
      assignedAdvisor: (leadResponse.assignedAdvisor as string) ?? '',
    };

    switch (lender) {
      case 'sbm':
        Event.emit('clevertap:sbm_lead_source', { ...customerLeadData, step: CleverTapEventEnum.SBM_LEAD_SOURCE });
        Event.emit('mixpanel:sbm_lead_source', { ...customerLeadData, step: MixPanelEventsEnum.SBM_LEAD_SOURCE });
        break;
      case 'dcb':
        Event.emit('clevertap:dcb_spense_lead_source', {
          ...customerLeadData,
          step: CleverTapEventEnum.DCB_SPENSE_LEAD_SOURCE,
        });
        Event.emit('mixpanel:dcb_spense_lead_source', {
          ...customerLeadData,
          step: MixPanelEventsEnum.DCB_SPENSE_LEAD_SOURCE,
        });
        break;
      case 'yesbank':
        Event.emit('clevertap:yes_bank_lead_source', {
          ...customerLeadData,
          step: CleverTapEventEnum.YES_BANK_LEAD_SOURCE,
        });
        Event.emit('mixpanel:yes_bank_lead_source', {
          ...customerLeadData,
          step: MixPanelEventsEnum.YES_BANK_LEAD_SOURCE,
        });
        break;
      case 'iob':
        Event.emit('clevertap:iob_lead_source', { ...customerLeadData, step: CleverTapEventEnum.IOB_LEAD_SOURCE });
        Event.emit('mixpanel:iob_lead_source', { ...customerLeadData, step: MixPanelEventsEnum.IOB_LEAD_SOURCE });
        break;
    }
  }
}

export default new CreditCardLeadService();
