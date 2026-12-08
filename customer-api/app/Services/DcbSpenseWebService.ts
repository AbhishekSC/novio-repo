import Event from '@ioc:Adonis/Core/Event';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import DcbSpenseService from 'App/Libraries/DcbSpense';
import DcbPreCheck, { PreCheckRequestDataType, PreCheckResponseType } from 'App/Libraries/DcbSpense/PreCheck/index';
import Customer from 'App/Models/Customer';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import Mobile from 'App/Models/Mobile';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import DcbRequestResponseLog from 'App/Models/DcbRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum, CustomerStatusEnum, EmailSourceEnum } from 'Contracts/enums/Customer';
import { CustomerCreditCardSourceEnum, SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { SecuredCreditCardVariantDepositAmount } from 'Contracts/constants/SecuredCards';
import {
  DcbCustomerStatusEnum,
  DcbCustomerSubStatusEnum,
  DcbSpenseModuleEnum,
  DcbSpenseStepEnum,
} from 'Contracts/enums/DcbSpense';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { DateTime } from 'luxon';
import { CustomerType } from './AdminReportDownloadLogService';
import CustomerService from './CustomerService';
import CustomerDcbSpenseService from './DcbSpenseService';
import MonitoringService from './MonitoringService';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import { randomUUID } from 'crypto';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { DcbSpenseMonitoringMapping } from 'App/Libraries/DcbSpense/index';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { LeadAttributionType } from 'Contracts/types/Customer';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';

export type DcbCustomerGenerateTokenWebResponseType = {
  success: boolean;
  data?: Partial<{
    token: string;
    url: string;
    redirectUrl: string;
  }>;
  errorDescription?: string;
};

export type CredilioDcbCustomerCreationDataPayload = {
  mobile: number;
  pan: string;
  fullName: string;
  employmentType: CustomerEmploymentTypeEnum;
  birthDate: string;
  netMonthlySalary?: number;
  annualIncome?: number;
  gender?: GenderEnum;
  pincode: number;
  credilioCustomerId?: number;
  utmSource?: string;
  utmCampaign?: string;
  leadDate?: DateTime;
  source?: CustomerLeadSourceTypeEnum;
  email: string;
  credilioLeadId: number;
  emailSource: EmailSourceEnum;
  resumeLink: string;
  organizationName?: string;
  channelName?: string;
  assignedAdvisor?: string;
  webSource?: string;
  deviceInfo?: DeviceInfoType;
};

export type DeviceInfoType = {
  ipAddress: string;
  browser?: string;
  os?: string;
  deviceId?: string;
  deviceBrand?: string;
};

export type ConsentDataType = {
  status: boolean;
  deviceInfo: DeviceInfoType;
};

export type DcbGenerateTokenRequestPayloadType = {
  mobile: number;
  credilioLeadId: number;
  webSource?: string;
  deviceId: string;
  ipAddress: string;
  fdAmount?: number;
};

export type DcbCheckEmailRequestPayloadType = {
  email: string;
  mobile?: string;
};

export type DcbCheckEmailResponseType = {
  status: ResponseStatusEnum;
};

export type DcbDedupeStatusResponseType = {
  eligibilityStatus: boolean;
  customerType?: CustomerType;
  dcbLeadExist?: boolean;
};

export type DcbLeadResponseType = {
  success: boolean;
  existing?: boolean;
  remark?: string;
  customer?: Customer;
};

class DcbSpenseWebService {
  public async checkEmail({ email, mobile }: DcbCheckEmailRequestPayloadType): Promise<DcbCheckEmailResponseType> {
    const normalizedEmail = email.trim().toLowerCase();

    const customerByEmail = await Customer.query().whereRaw('LOWER(email) = ?', [normalizedEmail]).first();

    if (!customerByEmail) {
      return { status: ResponseStatusEnum.SUCCESS };
    }

    if (mobile) {
      const customerByMobile = await CustomerService.getCustomerByMobile(Number(mobile));
      if (customerByMobile && customerByMobile.id === customerByEmail.id) {
        return { status: ResponseStatusEnum.SUCCESS };
      }
    }

    return { status: ResponseStatusEnum.FAILED };
  }

  public async generateToken({
    mobile,
    webSource,
    fdAmount,
  }: DcbGenerateTokenRequestPayloadType): Promise<DcbCustomerGenerateTokenWebResponseType> {
    fdAmount = fdAmount || SecuredCreditCardVariantDepositAmount.BASIC;
    const customer = await CustomerService.getCustomerByMobile(mobile);
    if (!customer) {
      return {
        success: false,
        errorDescription: 'Customer not found',
      };
    }

    const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
    if (!dcbCustomerDetail) {
      return {
        success: false,
        errorDescription: 'DCB lead not found',
      };
    }

    //   const dcbDeviceAdd = await this.ensureDcbDeviceAdded(dcbCustomerDetail, { deviceId, ipAddress });

    // if (!dcbDeviceAdd) {
    //   return {
    //     success: false,
    //     errorDescription: 'Something went wrong, please try again later',
    //   };
    // }

    const tokenData = await DcbSpenseService.generateToken({
      customer,
      email: dcbCustomerDetail.email,
      journeyType: SpenseJourneyTypeEnum.WEB,
      webSource,
      fdAmount,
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
        url: CustomerDcbSpenseService.getDcbSpenseUrl(DcbSpenseModuleEnum.LANDING),
      },
    };
  }

  public async createCustomerCheckDcbEligibilityAndCreateDcbLead(
    payload: CredilioDcbCustomerCreationDataPayload,
  ): Promise<DcbLeadResponseType> {
    try {
      const fdAmount = SecuredCreditCardVariantDepositAmount.BASIC;
      const birthDate = DateTime.fromFormat(payload.birthDate, 'dd-MM-yyyy');
      if (!birthDate.isValid) {
        return {
          success: false,
          remark: 'Enter a valid Date of Birth',
        };
      }

      const customer = await this.createOrUpdateCustomer(payload, birthDate);

      const customerMobile = await Mobile.findOneBy({ customerId: customer.id });
      if (!customerMobile) {
        return {
          success: false,
          existing: false,
          remark: 'User Mobile not found',
        };
      }

      const dcbLeads = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
      if (dcbLeads) {
        return {
          success: false,
          existing: false,
          remark: 'User DCB lead already exist',
        };
      }

      const {
        pan,
        fullName,
        email,
        emailSource,
        source,
        resumeLink,
        leadDate,
        credilioLeadId,
        organizationName,
        channelName,
        assignedAdvisor,
        webSource,
        deviceInfo,
      } = payload;

      const termsAndConditionDate = DateTime.now();

      const preCheckResponse = await this.checkEligibility(customer, {
        mobile: customerMobile.mobile,
        pan: customer.pan,
        email: customer?.email ?? email,
        birthDate,
        name: customer.fullName,
        termsAndConditionDate,
        deviceInfo,
      });
      const dcbSpenseUserId = preCheckResponse.response?.prospectId;
      if (
        !dcbSpenseUserId &&
        preCheckResponse?.response?.code &&
        ['PAN_INVALID:N', 'PAN_INVALID', 'BANKING_ONBOARDING_PAN_INVALID'].includes(preCheckResponse?.response?.code)
      ) {
        return {
          success: false,
          remark: 'PAN is invalid, Please enter valid PAN to proceed',
        };
      } else if (!dcbSpenseUserId && preCheckResponse?.response?.code === 'PAN002') {
        return {
          success: false,
          remark: 'Name is not as per PAN',
        };
      } else if (
        !dcbSpenseUserId &&
        preCheckResponse?.response?.code &&
        ['BANKING_ONBOARDING_CUSTOMER_EXISTS', 'BANKING_ONBOARDING_VALIDATION_FAILED'].includes(
          preCheckResponse.response.code,
        )
      ) {
        const isBankValidationFailed = preCheckResponse.response.code === 'BANKING_ONBOARDING_VALIDATION_FAILED';
        await this.createDcbLead({
          customer,
          mobile: customerMobile.mobile,
          pan,
          email,
          birthDate,
          termsAndCondition: true,
          fullName,
          lastName: fullName.includes(' ') ? fullName.split(' ').pop() : undefined,
          emailSource,
          dcbStatus: DcbCustomerStatusEnum.APPLICATION_REJECTED,
          dcbSubStatus: isBankValidationFailed
            ? DcbCustomerSubStatusEnum.NOT_ELIGIBLE_POLICY_DECLINE
            : DcbCustomerSubStatusEnum.EXISTING_DCB_CREDIT_CARD_HOLDER,
          fdAmount,
          dcbSpenseUserId,
          resumeLink,
          leadDate,
          source,
          credilioLeadId,
          organizationName,
          channelName,
          assignedAdvisor,
          webSource,
          deviceInfo,
        });
        return {
          success: false,
          existing: true,
          remark: isBankValidationFailed
            ? preCheckResponse?.response?.message ?? 'Customer not allowed per bank validation'
            : 'EXISTING_DCB_USER',
        };
      } else if (!dcbSpenseUserId && preCheckResponse?.response?.code === 'BANKING_ONBOARDING_AGE_RESTRICTION') {
        return {
          success: false,
          existing: false,
          remark: preCheckResponse?.response?.message ?? 'Age should be between 18 and 100',
        };
      } else if (!dcbSpenseUserId) {
        return {
          success: false,
          existing: false,
          remark: 'Something went wrong, please try again after some time',
        };
      }

      await this.createDcbLead({
        customer,
        mobile: customerMobile.mobile,
        pan,
        email,
        birthDate,
        termsAndCondition: true,
        fullName,
        lastName: fullName.includes(' ') ? fullName.split(' ').pop() : undefined,
        emailSource,
        dcbStatus: DcbCustomerStatusEnum.APPLICATION_INCOMPLETE,
        dcbSubStatus: DcbCustomerSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
        fdAmount,
        dcbSpenseUserId,
        resumeLink,
        source,
        credilioLeadId,
        organizationName,
        channelName,
        assignedAdvisor,
        webSource,
        deviceInfo,
      });

      return {
        success: true,
        remark: 'Create new DCB lead',
        customer,
      };
    } catch (error) {
      return {
        success: false,
        existing: false,
        remark:
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          Utils.collectionToString((error as any)?.response?.data) ||
          (error instanceof Error ? error.message : undefined) ||
          'Something went wrong, please try again after some time',
      };
    }
  }

  private async createOrUpdateCustomer(
    payload: CredilioDcbCustomerCreationDataPayload,
    birthDate: DateTime,
  ): Promise<Customer> {
    const {
      pan,
      mobile,
      email,
      fullName,
      netMonthlySalary,
      annualIncome,
      employmentType,
      gender,
      credilioCustomerId,
      pincode,
      source,
    } = payload;

    const customerDataPayload = {
      fullName,
      firstName: fullName.split(' ').shift(),
      lastName: fullName.includes(' ') ? fullName.split(' ').pop() : undefined,
      email,
      netMonthlySalary,
      annualIncome,
      employmentType,
      gender,
      credilioCustomerId,
      pincode,
      birthDate,
    };

    const existingMobile = await Mobile.findOneBy({ mobile });
    const customerByPan = pan ? await Customer.findManyBy({ pan }) : [];
    const profileByMobile = existingMobile ? await Customer.find(existingMobile.customerId) : null;
    const profileByPan = customerByPan[0] || null;

    if (!existingMobile) {
      if (profileByPan) {
        const customerMeta = Object.assign({}, profileByPan.meta, { sourceType: source });
        await Customer.validateUpdate(profileByPan.id, { ...customerDataPayload, meta: customerMeta });

        await Mobile.validateCreate({
          customerId: profileByPan.id,
          mobile: payload.mobile,
        });

        return profileByPan;
      }

      if (customerByPan.length >= Utils.MAX_MOBILE_PAN_MAPPING_COUNT) {
        throw new UnProcessableException('Maximum limit reached for this PAN. Please contact support.');
      }

      const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(payload.mobile);

      const customer = await Customer.validateCreate({
        status: CustomerStatusEnum.APPROVED,
        ...customerDataPayload,
        pan,
        registrationStartDate: DateTime.now(),
        code: unregisteredCustomer?.code,
        showDcb: true,
        meta: {
          customerType: CustomerType.M1P1,
          webDeviceId: randomUUID(),
          sourceType: source,
          attributionSource: AttributionSourceEnum.WEB,
        },
        utmSource: payload?.utmSource,
        utmCampaign: payload?.utmCampaign,
      });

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

      await CustomerTimeline.validateCreate({
        customerId: customer.id,
        status: RegistrationStatusEnum.CUSTOMER_REGISTERED,
        meta: {
          source: CustomerCreditCardSourceEnum.CREDILIO_PRO,
        },
      });

      return customer;
    }

    if (!profileByMobile) {
      throw new UnProcessableException('User not found');
    }

    if (profileByMobile.pan && profileByMobile.pan !== pan) {
      throw new UnProcessableException('User Exists with different Pan');
    }

    await profileByMobile.load('customerDcbLeadDetails');
    const isLeadExpired = profileByMobile.customerDcbLeadDetails?.status === DcbCustomerStatusEnum.LEAD_EXPIRED;

    const canUpdateUtmFields =
      isLeadExpired ||
      Utils.canUpdateUtmFields({
        utmSource: profileByMobile.utmSource,
        utmCampaign: profileByMobile.utmCampaign,
      });

    const canUpdatePan = pan && !profileByMobile.pan;
    const utmFields = canUpdateUtmFields
      ? {
          utmSource: payload?.utmSource,
          utmCampaign: payload?.utmCampaign,
        }
      : {};
    const meta = Object.assign({}, profileByMobile.meta, {
      sourceType: source,
      ...(canUpdateUtmFields ? { attributionSource: AttributionSourceEnum.WEB } : {}),
    });

    await Customer.validateUpdate(profileByMobile.id, {
      ...(canUpdatePan ? { pan } : {}),
      ...utmFields,
      meta,
      email:
        !profileByMobile.email || (profileByMobile.email && profileByMobile.email !== email)
          ? email
          : profileByMobile.email,
    });

    const updatedProfileByMobile = await Customer.find(profileByMobile.id);

    if (!updatedProfileByMobile) {
      throw new UnProcessableException('User not found after update');
    }

    return updatedProfileByMobile;
  }

  public async checkEligibility(
    customer: Customer,
    data: {
      mobile: number;
      email: string;
      pan: string;
      birthDate: DateTime;
      name: string;
      termsAndConditionDate: DateTime;
      deviceInfo?: DeviceInfoType;
    },
  ): Promise<{ status: ResponseStatusEnum; response?: PreCheckResponseType }> {
    const mobile = data.mobile;
    if (!mobile) {
      throw new UnProcessableException('Mobile not found');
    }

    const step = DcbSpenseStepEnum.PRE_CHECK_ELIGIBILITY;
    const requestPayload: PreCheckRequestDataType = {
      device: {
        device_uuid: data?.deviceInfo?.deviceId,
        phone_country_code: '+91',
        phone: `+91${mobile}`,
        email: data.email,
        ip: data?.deviceInfo?.ipAddress,
      },
      phone: {
        phone: `+91${mobile}`,
        validated_at: customer.createdAt.toFormat('yyyy-MM-dd HH:mm:ss'),
      },
      pan: {
        pan: data.pan,
        dob: data.birthDate.toFormat('yyyy-MM-dd'),
        name: data.name,
      },
      email: {
        email: data.email,
        validated_at: DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss'),
      },
    };

    try {
      const dcbPreCheck = new DcbPreCheck();

      const authToken = dcbPreCheck.jwtToken({
        phone: `${mobile}`,
        email: data.email,
      });
      const hrStart = process.hrtime.bigint();
      const checkEligibilityResponse = await dcbPreCheck.call(requestPayload, customer.id, authToken);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await DcbRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request: requestPayload,
        ...checkEligibilityResponse,
      });

      const isSuccessResponse = checkEligibilityResponse?.response?.type === 'success';

      MonitoringService.logMetric({
        code: DcbSpenseMonitoringMapping[step],
        responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        ...(isSuccessResponse
          ? {}
          : {
              error: {
                message: checkEligibilityResponse?.response?.message,
                code: checkEligibilityResponse?.response?.code,
              },
            }),
        response: checkEligibilityResponse?.response,
      });

      if (!checkEligibilityResponse.response) {
        return { status: ResponseStatusEnum.FAILED };
      }

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: checkEligibilityResponse.response as PreCheckResponseType,
      };
    } catch (error) {
      const errorResponse =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: PreCheckResponseType } }).response?.data
          : undefined;

      await DcbRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request: requestPayload,
        response: errorResponse || {},
      });
      return {
        status: ResponseStatusEnum.FAILED,
        response: errorResponse || {},
      };
    }
  }

  public async ensureDcbDeviceAdded(
    dcbCustomer: DcbCustomerDetail,
    options?: { deviceId?: string; ipAddress?: string },
  ): Promise<boolean> {
    if (
      dcbCustomer.dcbSpenseDeviceBindingStatus &&
      dcbCustomer.simBindingInfo?.ip &&
      dcbCustomer.simBindingInfo?.ip === options?.ipAddress &&
      dcbCustomer.simBindingInfo?.deviceId &&
      dcbCustomer.simBindingInfo?.deviceId === options?.deviceId
    ) {
      return true;
    }

    const ip = options?.ipAddress || dcbCustomer.simBindingInfo?.ip || '';
    const deviceUuid = options?.deviceId || dcbCustomer.simBindingInfo?.deviceId || '';

    const deviceSimBinding = await DcbSpenseService.deviceSimBinding(dcbCustomer, {
      phone: String(dcbCustomer.mobile),
      email: dcbCustomer.email,
      ip,
      deviceUuid,
      prospectId: dcbCustomer.dcbSpenseUserId,
      model: 'Unknown',
      manufacturer: 'Unknown',
    });

    const isSuccessResponse = deviceSimBinding?.response?.type === 'success';
    await DcbCustomerDetail.validateUpdate(dcbCustomer.id, {
      dcbSpenseDeviceBindingStatus: isSuccessResponse,
    });

    return isSuccessResponse;
  }

  private async createDcbLead({
    customer,
    mobile,
    email,
    pan,
    birthDate,
    termsAndCondition,
    lastName,
    fullName,
    emailSource,
    dcbStatus,
    dcbSubStatus,
    fdAmount,
    dcbSpenseUserId,
    resumeLink,
    leadDate,
    source,
    credilioLeadId,
    organizationName,
    channelName,
    assignedAdvisor,
    webSource,
    deviceInfo,
  }: {
    customer: Customer;
    mobile: number;
    email: string;
    pan: string;
    birthDate: DateTime;
    termsAndCondition: boolean;
    lastName?: string;
    fullName: string;
    emailSource: EmailSourceEnum;
    dcbStatus: DcbCustomerStatusEnum;
    dcbSubStatus: DcbCustomerSubStatusEnum;
    fdAmount?: number;
    dcbSpenseUserId?: string;
    resumeLink?: string;
    leadDate?: DateTime;
    source?: CustomerLeadSourceTypeEnum;
    credilioLeadId?: number;
    organizationName?: string;
    channelName?: string;
    assignedAdvisor?: string;
    webSource?: string;
    deviceInfo?: DeviceInfoType;
  }): Promise<void> {
    const subStatus =
      dcbStatus === DcbCustomerStatusEnum.APPLICATION_REJECTED
        ? dcbSubStatus
        : emailSource === EmailSourceEnum.GOOGLE
        ? DcbCustomerSubStatusEnum.GOOGLE_EMAIL_ID_VERIFIED
        : DcbCustomerSubStatusEnum.MANUAL_EMAIL_ID_ENTERED;

    await Customer.validateUpdate(customer.id, {
      email,
      pan,
      birthDate,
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

    const leadMetaFields: Partial<{
      organizationName: string;
      channelName: string;
      assignedAdvisor: string;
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
    if (leadDate) {
      leadMetaFields.leadDate = String(leadDate);
    }

    const dcbWebAttributionSnapshot: LeadAttributionType = {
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

    await DcbCustomerDetail.validateCreate({
      email,
      mobile,
      customerId: customer.id,
      termsAndConditions: termsAndCondition,
      termsAndConditionDate: DateTime.now(),
      credilioLeadId,
      dcbSpenseUserId,
      status: dcbStatus,
      subStatus: dcbSubStatus,
      journeyType: SpenseJourneyTypeEnum.WEB,
      source,
      creditCardVariant,
      simBindingInfo: {
        ip: deviceInfo?.ipAddress || '',
        deviceId: deviceInfo?.deviceId || '',
        simIdentifier: '',
      },
      meta: {
        fdAmount: String(fdAmount),
        webResumeLink: resumeLink,
        webSource,
        ...leadMetaFields,
        leadAttributions: { ...dcbWebAttributionSnapshot },
      },
    });

    await DcbTimeline.validateCreate({
      customerId: customer.id,
      status: dcbStatus,
      subStatus,
    });

    await DcbTimeline.validateCreate({
      customerId: customer.id,
      status: dcbStatus,
      subStatus: dcbSubStatus,
    });

    Event.emit('clevertap:dcb_email_capture', {
      customerId: customer.id,
      email,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.WEB,
    });

    Event.emit('mixpanel:dcb_email_capture', {
      customerId: customer.id,
      emailSource,
      journeyType: SpenseJourneyTypeEnum.WEB,
    });

    const customerLeadData = {
      customerId: customer.id,
      sourceType: source,
      organizationName: organizationName ?? '',
      channelName: channelName ?? '',
      assignedAdvisor: assignedAdvisor ?? '',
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
      journeyType: SpenseJourneyTypeEnum.WEB,
      email,
    });

    Event.emit('apps_flyer:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
    });

    Event.emit('mixpanel:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
      webhookData: {},
      journeyType: SpenseJourneyTypeEnum.WEB,
    });

    Event.emit('firebase:dcb_spense_journey_started', {
      customerId: customer.id,
      name: customer.fullName,
      webhookData: {},
      journeyType: SpenseJourneyTypeEnum.WEB,
      step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
    });
  }

  public async updateDcbCustomerLeadId(
    mobile: number,
    customerLeadId: number,
  ): Promise<{ success: boolean; message?: string }> {
    const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ mobile });
    if (!dcbCustomerDetail) {
      return {
        success: false,
        message: 'DCB Customer Detail not found for the given mobile number',
      };
    }

    await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
      credilioLeadId: customerLeadId,
    });

    Event.emit('clevertap:dcb_lead_web_resume_url', {
      customerId: dcbCustomerDetail.customerId,
      step: CleverTapEventEnum.DCB_LEAD_WEB_RESUME_URL,
      dcbLeadWebResumeUrl: Utils.getDcbLeadResumeUrl(customerLeadId),
    });

    return { success: true };
  }
}

export default new DcbSpenseWebService();
