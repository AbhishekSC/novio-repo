import Mobile from 'App/Models/Mobile';
import CustomerService from 'App/Services/CustomerService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SpenseService from 'App/Libraries/Spense';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum, SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import CreditCardLeadService from './CreditCardLeadService';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';
import { DateTime } from 'luxon';
import SbmVisaUser from 'App/Models/SbmVisaUser';
import CustomerSpenseService from './CustomerSpenseService';
import MigrationPreviewOutstandingService from 'App/Libraries/Spense/MigrationPreviewOutstanding';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { CustomerDetailsCaptureTypeEnum, CustomerScreenEnum, CustomerTypeEnum } from 'Contracts/enums/Customer';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import CredilioApi from 'App/Libraries/CredilioApi';
import { LenderEnum } from 'Contracts/enums/Lender';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import { LeadAttributionType } from 'Contracts/types/Customer';

export type SbmVisaMigrationDataResponseType = {
  data?: {
    screen: string;
    target: string;
    url: string;
    token: string;
  };
};

export type VisaMigrationCheckResult = {
  requiresMigration: boolean;
  screen?: string;
  customerType?: CustomerTypeEnum;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
};

export type OustandingPaymentApiResponseType = {
  data: {
    screen: string;
    target: string;
    action: OustandingPaymentActionType;
  };
};

export type OustandingPaymentActionType = {
  url: string;
  target: string;
};

class SbmVisaMigrationService {
  /**
   * Get migration token or URL based on customer's outstanding balance status
   * @param authUser - The authenticated mobile user
   * @returns SbmVisaMigrationDataResponseType with URL if outstanding balance exists, else token
   */
  public async getMigrationData(
    authUser: Mobile,
  ): Promise<OustandingPaymentApiResponseType | SbmVisaMigrationDataResponseType> {
    try {
      const customer = await CustomerService.getCustomerByMobile(authUser.mobile);
      const sbmVisaUser = await SbmVisaUser.findBy('mobile', authUser.mobile);
      const email = sbmVisaUser?.email || customer?.email;
      if (!customer) {
        throw new UnProcessableException('Customer not found');
      }
      if (!email) {
        throw new UnProcessableException('Email not found for the user. Migration cannot proceed.');
      }
      await customer.load('mobile');

      let migrationResponse;
      const requestPayload = { phone: String(authUser.mobile) };
      const step = SpenseStepEnum.VISA_PREVIEW_OUTSTANDING;
      const code = MonitoringCode.SBM_VISA2RUPAY_PREVIEW_OUTSTANDING;

      try {
        const migrationService = new MigrationPreviewOutstandingService();
        migrationResponse = await migrationService.call(requestPayload);

        // Store logs in SpenseRequestResponseLog
        await SpenseRequestResponseLog.validateCreate({
          customerId: customer.id,
          step,
          request: requestPayload,
          requestRaw: JSON.stringify(requestPayload),
          response: migrationResponse.response,
          responseRaw: migrationResponse.responseRaw,
          responseTime: migrationResponse.responseTime,
        });

        // Log success metric to New Relic
        MonitoringService.logMetric({
          code,
          responseTime: migrationResponse.responseTime,
          status: 'success',
          payload: requestPayload,
          response: migrationResponse.response,
        });
      } catch (error) {
        // Log error metric to New Relic
        MonitoringService.logMetric({
          code,
          status: 'error',
          payload: requestPayload,
          error: { message: error.message, stack: error.stack },
        });

        // Log the error but do not block the user flow
        await SpenseRequestResponseLog.validateCreate({
          customerId: customer.id,
          step,
          request: requestPayload,
          requestRaw: JSON.stringify(requestPayload),
          response: null,
          responseRaw: null,
          errorDetails: { message: error.message, stack: error.stack },
        });
      }

      // Set hasOutstandingPayment based on response
      if (migrationResponse?.response?.data?.totalPayable && migrationResponse.response.data.totalPayable > 0) {
        customer.hasOutstandingPayment = true;
      } else {
        customer.hasOutstandingPayment = false;
      }

      const customerLeadData = {
        customerId: customer.id,
        response: {
          code: migrationResponse?.response?.code,
          type: migrationResponse?.response?.type,
          message: migrationResponse?.response?.message,
          totalPayable: migrationResponse?.response?.data?.totalPayable,
        },
        isVisaCustomer: true,
      };

      if (customer.hasOutstandingPayment) {
        Event.emit('clevertap:sbm_visa2rupay_outstanding_payment_pending', {
          ...customerLeadData,
          step: CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING,
        });

        Event.emit('mixpanel:sbm_visa2rupay_outstanding_payment_pending', {
          ...customerLeadData,
          step: MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING,
        });
      } else {
        Event.emit('clevertap:sbm_visa2rupay_outstanding_payment_done', {
          ...customerLeadData,
          step: CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE,
        });

        Event.emit('mixpanel:sbm_visa2rupay_outstanding_payment_done', {
          ...customerLeadData,
          step: MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE,
        });
      }

      await customer.save();

      const subStatus = customer.hasOutstandingPayment
        ? CredilioGildSubStatusEnum.PAY_VISA_OUTSTANDING
        : CredilioGildSubStatusEnum.VISA_MIGRATION_TO_START;
      const status = CredilioGildStatusEnum.REGISTRATION;
      const sbmCustomerDetails = await SbmCustomerDetail.findOneBy({ customerId: customer.id });

      let lead;
      if (!sbmCustomerDetails) {
        lead = await CreditCardLeadService.newSbmLead(customer, subStatus, email, true);
        const visaAttributionSnapshot: LeadAttributionType = {
          utmSource: lead.data?.organizationCode ?? undefined,
          utmCampaign: lead.data?.organizationCode ?? undefined,
          organizationCode: lead.data?.organizationCode ?? undefined,
          referrer: customer.referrer ?? undefined,
          attributionSource: AttributionSourceEnum.CREDILIO,
          assignmentDate: DateTime.now().toISO(),
        };
        await SbmCustomerDetail.validateCreate({
          email: email,
          mobile: customer.mobile.mobile,
          customerId: customer.id,
          termsAndConditionDate: DateTime.now(),
          credilioLeadId: lead.data?.leadId,
          status,
          subStatus,
          journeyType: SpenseJourneyTypeEnum.APP,
          source: lead.data?.sourceType,
          meta: {
            isSbmVisaUser: true,
            ...(lead.data?.organizationCode ? { leadAttributions: { ...visaAttributionSnapshot } } : {}),
          },
        });

        await SbmCustomerTimeline.validateCreate({
          customerId: customer.id,
          status: CredilioGildStatusEnum.REGISTRATION,
          subStatus,
        });

        await CreditCardLeadService.updateLeadTrackingMeta('sbm', customer.id, lead.data ?? {});

        //trigger journey started event for visa migration
        Event.emit('clevertap:sbm_visa2rupay_journey_started', {
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.APP,
          step: CleverTapEventEnum.VISA2RUPAY_JOURNEY_STARTED,
        });
        Event.emit('mixpanel:sbm_visa2rupay_journey_started', {
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.APP,
          step: MixPanelEventsEnum.VISA2RUPAY_JOURNEY_STARTED,
        });
      } else {
        if (!sbmCustomerDetails.meta?.isSbmVisaUser) {
          lead = await CreditCardLeadService.newSbmLead(customer, subStatus, email, true);
          //trigger journey started event for visa migration if !sbmCustomerDetail.meta.isSbmVisaUser === false.
          Event.emit('clevertap:sbm_visa2rupay_journey_started', {
            customerId: customer.id,
            journeyType: SpenseJourneyTypeEnum.APP,
            step: CleverTapEventEnum.VISA2RUPAY_JOURNEY_STARTED,
          });
          Event.emit('mixpanel:sbm_visa2rupay_journey_started', {
            customerId: customer.id,
            journeyType: SpenseJourneyTypeEnum.APP,
            step: MixPanelEventsEnum.VISA2RUPAY_JOURNEY_STARTED,
          });
        } else {
          const eventStatusSubStatus = await EventStatusSubStatusMapping.findOneBy({
            lenderId: LenderEnum.CREDILIO_GILD,
            subStatus,
          });

          await CredilioApi.updateSbmApplicationStatus(customer.id, sbmCustomerDetails.credilioLeadId, {
            current: status,
            subStatus:
              subStatus === CredilioGildSubStatusEnum.VISA_MIGRATION_TO_START
                ? 'Visa Migration To Start'
                : eventStatusSubStatus?.displaySubStatus || subStatus,
            canUpdateLeadStatus: true,
            isSbmVisaMigrationUser: true,
          });
        }

        const visaAttributionSnapshot: LeadAttributionType = {
          utmSource: lead?.data?.organizationCode ?? undefined,
          utmCampaign: lead?.data?.organizationCode ?? undefined,
          organizationCode: lead?.data?.organizationCode ?? undefined,
          referrer: customer.referrer ?? undefined,
          attributionSource: AttributionSourceEnum.CREDILIO,
          assignmentDate: DateTime.now().toISO(),
        };
        await SbmCustomerDetail.validateUpdate(sbmCustomerDetails.id, {
          email: email,
          mobile: customer.mobile.mobile,
          customerId: customer.id,
          termsAndConditionDate: DateTime.now(),
          credilioLeadId: lead?.data?.leadId,
          status,
          subStatus,
          journeyType: SpenseJourneyTypeEnum.APP,
          meta: {
            leadDate: lead?.data?.leadDate,
            advisorCode: lead?.data?.advisorCode,
            assignedAdvisor: lead?.data?.assignedAdvisor,
            organizationCode: lead?.data?.organizationCode,
            organizationName: lead?.data?.organizationName,
            currentRelationshipManagerName: lead?.data?.currentRelationshipManagerName,
            regionalSalesManagerName: lead?.data?.regionalSalesManagerName,
            channelName: lead?.data?.channelName,
            isSbmVisaUser: true,
            ...(lead?.data?.organizationCode ? { leadAttributions: { ...visaAttributionSnapshot } } : {}),
          },
        });

        await SbmCustomerTimeline.validateCreate({
          customerId: customer.id,
          status,
          subStatus,
        });

        await CreditCardLeadService.updateLeadTrackingMeta('sbm', customer.id, lead?.data ?? {});
      }

      // If customer has outstanding payment, return the payment URL
      if (customer.hasOutstandingPayment) {
        return {
          data: {
            screen: CustomerScreenEnum.SBM_VISA_RUPAY_MIGRATION_BOTTOM_SHEET,
            target: 'INAPP',
            action: {
              url: 'https://tinyurl.com/PReminder',
              target: 'BROWSER',
            },
          },
        };
      }

      const tokenResponse = await SpenseService.generateToken({
        customer,
        email,
        moduleType: SpenseModuleEnum.VISA_TO_RUPAY_MIGRATION,
        journeyType: SpenseJourneyTypeEnum.APP,
      });

      if (tokenResponse.status === ResponseStatusEnum.FAILED) {
        throw new UnProcessableException('Something went wrong. Please try again later');
      }

      if (!tokenResponse.response || !tokenResponse.response?.token) {
        throw new UnProcessableException('Something went wrong. Please try again');
      }

      return {
        data: {
          screen: CustomerScreenEnum.SBM_SDK_WEBVIEW,
          target: 'INAPP',
          url: CustomerSpenseService.getSpenseUrl(SpenseModuleEnum.VISA_TO_RUPAY_MIGRATION),
          token: tokenResponse.response.token,
        },
      };
    } catch (error) {
      throw new UnProcessableException('An error occurred while processing the migration data', error);
    }
  }

  /**
   * Check if the user requires visa migration flow
   * @param mobile - The mobile number to check
   * @returns VisaMigrationCheckResult with migration status and screen details
   */
  public async checkVisaMigrationFlow(mobile: number): Promise<VisaMigrationCheckResult> {
    const existingCustomer = await CustomerService.getCustomerByMobile(mobile);

    if (!existingCustomer || !existingCustomer.fullName) {
      return { requiresMigration: false };
    }

    // Check if mobile is present in SbmVisaUser table
    const sbmVisaUser = await SbmVisaUser.findBy('mobile', mobile);

    if (!sbmVisaUser) {
      return { requiresMigration: false };
    }

    const customerType = CustomerTypeEnum.EXISTING;
    const customerDetailsCaptureType = existingCustomer.meta?.customerDetailsCaptureType;

    // Set isVisaCustomer flag
    existingCustomer.isVisaCustomer = true;
    await existingCustomer.save();

    // Find sbmCustomerDetails
    const sbmCustomerDetails = await SbmCustomerDetail.findBy('customerId', existingCustomer.id);
    const dcbCustomerDetails = await DcbCustomerDetail.findBy('customerId', existingCustomer.id);
    const yesCustomerDetails = await YesBankCustomerDetail.findBy('customerId', existingCustomer.id);

    if (sbmVisaUser && !existingCustomer.isVisaRupayMigrationDone) {
      // Check if visa migration is already in progress
      if (
        [CredilioGildStatusEnum.REGISTRATION, CredilioGildStatusEnum.CARD_SETUP].includes(
          sbmCustomerDetails?.status as CredilioGildStatusEnum,
        ) &&
        [
          CredilioGildSubStatusEnum.VISA_MIGRATION_STARTED,
          CredilioGildSubStatusEnum.VISA_CARD_BLOCKED,
          CredilioGildSubStatusEnum.VISA_CARD_CLOSED,
          CredilioGildSubStatusEnum.RUPAY_CARD_SETUP,
        ].includes(sbmCustomerDetails?.subStatus as CredilioGildSubStatusEnum)
      ) {
        return { requiresMigration: false };
      }

      // Check if visa migration is needed
      if (!sbmCustomerDetails?.cardIssued && !dcbCustomerDetails?.cardIssued && !yesCustomerDetails?.isCardIssued) {
        return {
          requiresMigration: true,
          screen: RegistrationScreenEnum.SBM_VISA_RUPAY_MIGRATION,
          customerType,
          customerDetailsCaptureType,
        };
      }
    }
    return { requiresMigration: false };
  }
}

export default new SbmVisaMigrationService();
