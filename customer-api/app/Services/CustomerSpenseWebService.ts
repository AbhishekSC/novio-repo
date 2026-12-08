import Event from '@ioc:Adonis/Core/Event';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import SpenseService from 'App/Libraries/Spense';
import Customer from 'App/Models/Customer';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import Mobile from 'App/Models/Mobile';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import Utils from 'App/Utils/Utils';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { CustomerEmploymentTypeEnum, CustomerStatusEnum, EmailSourceEnum } from 'Contracts/enums/Customer';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';
import { RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import {
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  CustomerLeadSourceTypeEnum,
  SpenseModuleEnum,
} from 'Contracts/enums/SbmSpense';
import { DateTime } from 'luxon';
import { CustomerType } from './AdminReportDownloadLogService';
import CustomerService from './CustomerService';
import CustomerSpenseService from './CustomerSpenseService';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import { randomUUID } from 'crypto';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import SbmSingularAttributionHistory from 'App/Models/SbmSingularAttributionHistory';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import NovioCardsService from './NovioCardsService';
import { LeadAttributionType } from 'Contracts/types/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

export type CustomerGenerateTokenWebResponseType = {
  success: boolean;
  data?: Partial<{
    token: string;
    url: string;
    redirectUrl: string;
  }>;
  errorDescription?: string;
};

export type CredilioCustomerCreationDataPayload = {
  mobile: number;
  pan?: string;
  fullName: string;
  employmentType: CustomerEmploymentTypeEnum;
  birthDate?: string;
  netMonthlySalary?: number;
  annualIncome?: number;
  gender?: GenderEnum;
  pincode: number;
  credilioCustomerId?: number;
  utmSource?: string;
  utmCampaign?: string;
  source?: CustomerLeadSourceTypeEnum;
};

export type SbmNewLeadCreationRequestType = {
  customerCode: string;
  email: string;
  credilioLeadId: number;
  emailSource: EmailSourceEnum;
  resumeLink: string;
  leadDate?: DateTime;
  source?: CustomerLeadSourceTypeEnum;
  organizationName?: string;
  channelName?: string;
  assignedAdvisor?: string;
  advisorCode?: string;
  gclId?: string;
};

export type GenerateTokenRequestPayloadType = {
  mobile: number;
  credilioLeadId: number;
  webSource?: string;
};

export type DedupeStatusResponseType = {
  eligibilityStatus: boolean;
  customerType?: CustomerType;
  sbmLeadExist?: boolean;
  hasCardIssuedOrPostFdLender?: boolean;
};

export type CustomerOrLeadCreateResponseType = {
  success: boolean;
  customerCode?: string;
  errorDescription?: string;
  existing?: boolean;
};

class CustomerSpenseWebService {
  public async generateToken({
    mobile,
    webSource,
  }: GenerateTokenRequestPayloadType): Promise<CustomerGenerateTokenWebResponseType> {
    const customer = await CustomerService.getCustomerByMobile(mobile);
    if (!customer) {
      return {
        success: false,
        errorDescription: 'Customer not found',
      };
    }

    const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ customerId: customer.id });
    if (!sbmCustomerDetail) {
      return {
        success: false,
        errorDescription: 'Sbm lead not found',
      };
    }

    await customer.load('mobile');

    const tokenData = await SpenseService.generateToken({
      customer,
      email: sbmCustomerDetail.email,
      moduleType: SpenseModuleEnum.LANDING,
      journeyType: SpenseJourneyTypeEnum.WEB,
      webSource,
    });

    if (tokenData.status === ResponseStatusEnum.FAILED) {
      return {
        success: false,
        errorDescription: 'Something went wrong. Please try again later',
      };
    }

    if (!tokenData.response) {
      return {
        success: false,
        errorDescription: 'Could not generate token please try again',
      };
    }

    return {
      success: true,
      data: {
        token: tokenData.response.token,
        url: CustomerSpenseService.getSpenseUrl(SpenseModuleEnum.LANDING),
        redirectUrl: tokenData.redirectUrl,
      },
    };
  }

  public async dedupeCheck({ mobile, pan }: { mobile: number; pan?: string }): Promise<DedupeStatusResponseType> {
    const customerByMobile = await CustomerService.getCustomerByMobile(mobile);
    await customerByMobile?.load('customerSbmLeadDetails');

    if (customerByMobile) {
      const action = await NovioCardsService.getOtherAppliedLenderDetails(customerByMobile, true);
      if (action) {
        return {
          eligibilityStatus: false,
          sbmLeadExist: !!customerByMobile.customerSbmLeadDetails,
          hasCardIssuedOrPostFdLender: true,
        };
      }
    }

    if (customerByMobile && customerByMobile.pan && pan && customerByMobile.pan !== pan) {
      return {
        customerType: CustomerType.M1P2,
        eligibilityStatus: false,
        sbmLeadExist: !!customerByMobile?.customerSbmLeadDetails,
      };
    }

    if (
      customerByMobile &&
      customerByMobile?.customerSbmLeadDetails &&
      ![CredilioGildStatusEnum.APPLICATION_REJECTED, CredilioGildStatusEnum.LEAD_EXPIRED].includes(
        customerByMobile?.customerSbmLeadDetails?.status,
      )
    ) {
      return {
        customerType: CustomerType.M1P1,
        eligibilityStatus: false,
        sbmLeadExist: true,
      };
    }

    return {
      eligibilityStatus: true,
    };
  }

  public async createOrUpdateCustomer(
    payload: CredilioCustomerCreationDataPayload,
  ): Promise<CustomerOrLeadCreateResponseType> {
    const {
      pan,
      mobile,
      fullName,
      birthDate,
      netMonthlySalary,
      annualIncome,
      employmentType,
      gender,
      credilioCustomerId,
      pincode,
      source,
    } = payload;

    try {
      let existingCustomer;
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
        const customerByPan = pan
          ? await Customer.query().where({ pan }).whereNot({ id: existingCustomer.id }).first()
          : null;

        await existingCustomer.load('customerSbmLeadDetails');
        const isLeadExpired = existingCustomer.customerSbmLeadDetails?.status === CredilioGildStatusEnum.LEAD_EXPIRED;

        const canUpdateUtmFields =
          isLeadExpired ||
          Utils.canUpdateUtmFields({
            utmSource: existingCustomer.utmSource,
            utmCampaign: existingCustomer.utmCampaign,
          });

        if (canUpdateUtmFields) {
          const utmSource = payload?.utmSource;
          const utmCampaign = payload.utmCampaign;
          const customerMeta = Object.assign({}, existingCustomer.meta, {
            sourceType: source,
            attributionSource: AttributionSourceEnum.WEB,
          });
          await Customer.validateUpdate(existingCustomer.id, {
            ...(pan && !customerByPan ? { pan } : {}),
            utmSource,
            utmCampaign,
            meta: customerMeta,
          });
        }

        if (payload.utmSource || payload.utmCampaign) {
          await SbmSingularAttributionHistory.validateCreate({
            customerId: existingCustomer.id,
            utmSource: payload?.utmSource,
            utmCampaign: payload?.utmCampaign,
            assignmentDate: DateTime.now(),
            source: AttributionSourceEnum.WEB,
          });
        }

        return {
          customerCode: existingCustomer.code,
          success: true,
          existing: true,
        };
      }

      if (!existingMobile) {
        const customerByPan = pan ? await Customer.query().where({ pan }).first() : null;
        if (customerByPan) {
          const customerMeta = Object.assign({}, customerByPan.meta, { sourceType: source });
          await Customer.validateUpdate(customerByPan.id, { ...customerDataPayload, meta: customerMeta });
          return {
            success: true,
            customerCode: customerByPan.code,
          };
        }
      }

      const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(payload.mobile);
      const customer = await Customer.validateCreate({
        status: CustomerStatusEnum.APPROVED,
        ...customerDataPayload,
        pan,
        registrationStartDate: DateTime.now(),
        code: unregisteredCustomer?.code,
        showSbm: true,
        meta: {
          customerType: CustomerType.M1P1,
          webDeviceId: randomUUID(),
          sourceType: source,
          attributionSource: AttributionSourceEnum.WEB,
        },
        utmSource: payload?.utmSource,
        utmCampaign: payload?.utmCampaign,
      });

      if (payload.utmSource || payload.utmCampaign) {
        await SbmSingularAttributionHistory.validateCreate({
          customerId: customer.id,
          utmSource: payload?.utmSource,
          utmCampaign: payload?.utmCampaign,
          assignmentDate: DateTime.now(),
          source: AttributionSourceEnum.WEB,
        });
      }

      await Mobile.validateCreate({
        customerId: customer.id,
        mobile: payload.mobile,
      });

      Event.emit('clevertap:registration_completed', {
        customerId: customer.id,
        sourceType: source,
      });

      Event.emit('singular:registration_completed', {
        customerId: customer.id,
      });

      Event.emit('apps_flyer:registration_completed', {
        customerId: customer.id,
      });

      Event.emit('mixpanel:registration_completed', {
        customerId: customer.id,
        sourceType: source,
      });

      await UnregisteredCustomer.deleteBy({ mobile: payload.mobile });

      await CustomerTimeline.validateCreate({
        customerId: customer.id,
        status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
        meta: {
          source: CustomerCreditCardSourceEnum.CREDILIO_PRO,
        },
      });

      return {
        success: true,
        customerCode: customer.code,
      };
    } catch (error) {
      return {
        success: false,
        errorDescription: Utils.collectionToString(error),
      };
    }
  }

  public async createNewSbmLead({
    customerCode,
    credilioLeadId,
    email,
    emailSource,
    resumeLink,
    leadDate,
    source,
    organizationName,
    channelName,
    assignedAdvisor,
    advisorCode,
    gclId,
  }: SbmNewLeadCreationRequestType): Promise<CustomerOrLeadCreateResponseType> {
    const customer = await Customer.findOneBy({ code: customerCode });
    if (!customer) {
      return {
        success: false,
        errorDescription: 'Customer not found',
        existing: false,
      };
    }

    await customer.load('customerSbmLeadDetails');
    const isLeadExpired = customer.customerSbmLeadDetails?.status === CredilioGildStatusEnum.LEAD_EXPIRED;
    if (customer.customerSbmLeadDetails && !isLeadExpired) {
      return {
        success: false,
        errorDescription: 'SBM lead already exist',
        existing: true,
      };
    }

    await customer.load('mobile');
    if (!customer.mobile?.mobile) {
      return {
        success: false,
        errorDescription: 'Mobile not found',
        existing: false,
      };
    }

    const subStatus =
      emailSource === EmailSourceEnum.GOOGLE
        ? CredilioGildSubStatusEnum.GOOGLE_EMAIL_ID_VERIFIED
        : CredilioGildSubStatusEnum.MANUAL_EMAIL_ID_ENTERED;

    if (customer.email !== email) {
      await Customer.validateUpdate(customer.id, {
        email,
      });
    }

    const leadMetaFields: Partial<{
      organizationName: string;
      channelName: string;
      assignedAdvisor: string;
      advisorCode: string;
      leadDate: string;
    }> = {};

    if (organizationName) {
      leadMetaFields.organizationName = organizationName;
    }
    if (channelName) {
      leadMetaFields.channelName = channelName;
    }
    if (assignedAdvisor) {
      leadMetaFields.assignedAdvisor = assignedAdvisor;
    }
    if (advisorCode) {
      leadMetaFields.advisorCode = advisorCode;
    }
    if (leadDate) {
      leadMetaFields.leadDate = String(leadDate);
    }

    const leadAttributionSnapshot: LeadAttributionType = {
      utmSource: customer.utmSource,
      utmCampaign: customer.utmCampaign,
      referrer: customer.referrer,
      organizationCode:
        Utils.extractOrganizationCode(customer.utmCampaign || '') ??
        Utils.extractOrganizationCode(customer.utmSource || '') ??
        customer.utmOrgCode,
      attributionSource: customer.meta?.attributionSource,
      assignmentDate: DateTime.now().toISO(),
      utm: customer.meta?.utm ?? {},
    };

    const sbmVersion = customer.sbmVersion ?? SbmVersionEnum.SMT;

    const leadPayload = {
      email,
      mobile: customer.mobile.mobile,
      termsAndConditions: true,
      termsAndConditionDate: DateTime.now(),
      credilioLeadId,
      status: CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
      subStatus: CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
      journeyType: SpenseJourneyTypeEnum.WEB,
      meta: Object.assign({}, customer.customerSbmLeadDetails?.meta, {
        webResumeLink: resumeLink,
        ...leadMetaFields,
        leadAttributions: { ...leadAttributionSnapshot },
      }),
      source,
      gclId: gclId ?? '',
      sbmVersion,
    };

    if (!customer.customerSbmLeadDetails) {
      await SbmCustomerDetail.validateCreate({
        ...leadPayload,
        customerId: customer.id,
      });
    } else {
      await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
        ...leadPayload,
        createdAt: DateTime.now(),
      });
    }
    await SbmCustomerTimeline.validateCreate({
      customerId: customer.id,
      status: CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
      subStatus,
    });

    await SbmCustomerTimeline.validateCreate({
      customerId: customer.id,
      status: CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
      subStatus: CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
    });

    Event.emit('clevertap:email_capture', {
      customerId: customer.id,
      email,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.WEB,
    });

    const customerLeadData = {
      customerId: customer.id,
      sourceType: source,
      organizationName,
      channelName,
      assignedAdvisor,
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

    Event.emit('mixpanel:email_capture', {
      customerId: customer.id,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.WEB,
    });

    Event.emit('clevertap:sbm_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      journeyType: SpenseJourneyTypeEnum.WEB,
      email,
      sbmVersion,
    });

    Event.emit('apps_flyer:sbm_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
    });
    Event.emit('apps_flyer:sbm_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
    });

    Event.emit('mixpanel:sbm_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
      journeyType: SpenseJourneyTypeEnum.WEB,
      sbmVersion,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.SBM_JOURNEY_STARTED,
      status: 'success',
      attributes: { customerId: customer.id },
      payload: {
        email,
        leadId: credilioLeadId,
        sourceType: source,
        organizationName,
        channelName,
        assignedAdvisor,
        sbmVersion,
        journeyType: SpenseJourneyTypeEnum.WEB,
        isReApplyAfterExpiry: isLeadExpired,
      },
    });

    return {
      success: true,
      customerCode: customer.code,
    };
  }

  public async updateSbmCustomerLeadId({
    mobile,
    customerLeadId,
    source,
    organizationName,
    channelName,
    assignedAdvisor,
    advisorCode,
    utmSource,
    utmCampaign,
    referrer,
  }: {
    mobile: number;
    customerLeadId: number;
    source?: CustomerLeadSourceTypeEnum;
    organizationName?: string;
    channelName?: string;
    assignedAdvisor?: string;
    advisorCode?: string;
    utmSource?: string;
    utmCampaign?: string;
    referrer?: string;
  }): Promise<{ success: boolean; message?: string }> {
    const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ mobile });
    if (!sbmCustomerDetail) {
      return {
        success: false,
        message: 'SBM Customer Detail not found for the given mobile number',
      };
    }

    const isLeadExpired = sbmCustomerDetail.status === CredilioGildStatusEnum.LEAD_EXPIRED;

    if (isLeadExpired) {
      const customer = await Customer.find(sbmCustomerDetail.customerId);

      const lastNonExpiredTimeline = await SbmCustomerTimeline.query()
        .where('customerId', sbmCustomerDetail.customerId)
        .whereNot('status', CredilioGildStatusEnum.LEAD_EXPIRED)
        .orderBy('createdAt', 'desc')
        .first();

      const restoredStatus = lastNonExpiredTimeline?.status ?? CredilioGildStatusEnum.APPLICATION_INCOMPLETE;
      const restoredSubStatus =
        lastNonExpiredTimeline?.subStatus ?? CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING;

      const resolvedUtmSource = utmSource ?? customer?.utmSource;
      const resolvedUtmCampaign = utmCampaign ?? customer?.utmCampaign;
      const resolvedReferrer = referrer ?? customer?.referrer;

      const leadAttributionSnapshot: LeadAttributionType = {
        utmSource: resolvedUtmSource,
        utmCampaign: resolvedUtmCampaign,
        referrer: resolvedReferrer,
        organizationCode:
          Utils.extractOrganizationCode(resolvedUtmCampaign || '') ??
          Utils.extractOrganizationCode(resolvedUtmSource || '') ??
          customer?.utmOrgCode,
        attributionSource: customer?.meta?.attributionSource,
        assignmentDate: DateTime.now().toISO(),
        utm: customer?.meta?.utm ?? {},
      };

      const leadMeta = {
        ...(organizationName ? { organizationName } : {}),
        ...(channelName ? { channelName } : {}),
        ...(assignedAdvisor ? { assignedAdvisor } : {}),
        ...(advisorCode ? { advisorCode } : {}),
        leadAttributions: { ...leadAttributionSnapshot },
      };

      await SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, {
        credilioLeadId: customerLeadId,
        status: restoredStatus,
        subStatus: restoredSubStatus,
        ...(source ? { source } : {}),
        meta: leadMeta,
      });

      await SbmCustomerTimeline.validateCreate({
        customerId: sbmCustomerDetail.customerId,
        status: restoredStatus,
        subStatus: restoredSubStatus,
      });

      const customerLeadData = {
        customerId: sbmCustomerDetail.customerId,
        sourceType: source ?? sbmCustomerDetail.source,
        organizationName: leadMeta.organizationName,
        channelName: leadMeta.channelName,
        assignedAdvisor: leadMeta.assignedAdvisor,
        sbmVersion: sbmCustomerDetail.sbmVersion ?? undefined,
      };

      Event.emit('clevertap:sbm_lead_source', {
        ...customerLeadData,
        step: CleverTapEventEnum.SBM_LEAD_SOURCE,
      });
      Event.emit('mixpanel:sbm_lead_source', {
        ...customerLeadData,
        step: MixPanelEventsEnum.SBM_LEAD_SOURCE,
      });
    } else {
      await SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, {
        credilioLeadId: customerLeadId,
      });
    }

    Event.emit('clevertap:sbm_lead_web_resume_url', {
      customerId: sbmCustomerDetail.customerId,
      step: CleverTapEventEnum.SBM_LEAD_WEB_RESUME_URL,
      sbmLeadWebResumeUrl: Utils.getSbmLeadResumeUrl(customerLeadId),
    });

    return { success: true };
  }
}

export default new CustomerSpenseWebService();
