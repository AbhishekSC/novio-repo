import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import CustomerService from 'App/Services/CustomerService';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  CustomerSbmSummaryTimelineEnum,
  CustomerSummaryHistorySourceEnum,
  SbmQueueStatusEnum,
  SpenseEventNamesEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookEventStatusEnum,
  SpenseWebhookEventTypeEnumMapping,
} from 'Contracts/enums/SbmSpense';
import {
  SpenseAddressDetailsType,
  SpenseDecryptedDataType,
  SpenseDecryptedDataType10,
  SpenseDecryptedDataType18,
  SpenseDecryptedDataType2,
  SpenseDecryptedDataType21,
  SpenseDecryptedDataType22,
  SpenseDecryptedDataType23,
  SpenseDecryptedDataType27,
  SpenseDecryptedDataType32,
  SpenseDecryptedDataType33,
  SpenseDecryptedDataType36,
} from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
import CredilioApiService from 'App/Libraries/CredilioApi';
import NovioUpiService from 'App/Services/Upi/NovioUpiService';

type PayloadType = { customerSbmSummaryLogId: number; customerSpenseTimelineId?: number };

export type CustomerSbmSummaryProcessEventOptionsType = {
  customerId: number;
  customerSpenseTimelineId: number;
  event: SpenseEventNamesEnum;
  eventDetails: SpenseDecryptedDataType | Record<string, unknown>;
  eventReceivedDate?: DateTime;
  spenseWebhookLogId?: number;
  status: SbmQueueStatusEnum;
};

class CustomerSbmSummaryQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError(
    { customerSbmSummaryLogId, customerSpenseTimelineId }: PayloadType,
    error: string,
  ): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.CUSTOMER_SBM_SUMMARY,
      status: 'error',
      error: { message: error },
    });

    if (customerSpenseTimelineId) {
      await CustomerSpenseTimeline.validateUpdate(customerSpenseTimelineId, {
        isSummaryProcessed: false,
      });
    }

    await CustomerSbmSummaryQueueLog.validateUpdate(customerSbmSummaryLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error },
      status: SbmQueueStatusEnum.FAILED,
    });
  }

  public async send(options: CustomerSbmSummaryProcessEventOptionsType): Promise<void> {
    const customerSbmSummaryQueueLog = await CustomerSbmSummaryQueueLog.validateCreate(options);

    try {
      await this.add({
        customerSbmSummaryLogId: customerSbmSummaryQueueLog.id,
      });
    } catch (error) {
      await this.storeError(
        {
          customerSbmSummaryLogId: customerSbmSummaryQueueLog.id,
          customerSpenseTimelineId: customerSbmSummaryQueueLog.customerSpenseTimelineId,
        },
        error,
      );
    }
  }

  public async retry({ customerSbmSummaryLogId, customerSpenseTimelineId }: PayloadType): Promise<void> {
    try {
      await this.add({ customerSbmSummaryLogId });
    } catch (error) {
      await this.storeError({ customerSbmSummaryLogId, customerSpenseTimelineId }, error);
    }
  }

  public async process({ customerSbmSummaryLogId }: PayloadType): Promise<boolean> {
    const customerSbmSummaryQueueLog = await CustomerSbmSummaryQueueLog.find(customerSbmSummaryLogId);
    if (customerSbmSummaryQueueLog?.processed) {
      return true;
    }

    if (!customerSbmSummaryQueueLog?.event) {
      return false;
    }

    try {
      const { customerId, event, eventDetails, customerSpenseTimelineId } = customerSbmSummaryQueueLog;
      const customer = await CustomerService.getCustomer({ customerId });
      const existingCustomerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });
      const eventReceivedDate = DateTime.fromJSDate(new Date(String(customerSbmSummaryQueueLog.eventReceivedDate)));

      const customerSpenseTimeline = await CustomerSpenseTimeline.find(customerSpenseTimelineId);

      if (!customerSpenseTimeline) {
        throw 'Customer Spense Timeline not found';
      }

      const customerSbmSummary: Partial<CustomerSbmSummary> = {
        referer: customer.referrer,
        utmSource: customer.utmSource,
        utmCampaign: customer.utmCampaign,
      };

      let type: string | null = null;
      let status: string | null = null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const eventPayload: any = eventDetails?.event;

      const eventCreationDate = (eventPayload as SpenseDecryptedDataType2)?.created_at;

      const incomingCreatedAt =
        eventCreationDate && DateTime.fromISO(eventCreationDate).isValid
          ? DateTime.fromISO(eventCreationDate).setZone('utc')
          : eventCreationDate && DateTime.fromJSDate(new Date(eventCreationDate)).isValid
          ? DateTime.fromJSDate(new Date(eventCreationDate)).setZone('utc')
          : null;

      switch (event) {
        case SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE:
          type = (eventPayload as SpenseDecryptedDataType22)?.data?.type ?? null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            const dateOfBirth = (eventPayload as SpenseDecryptedDataType22)?.data?.dob ?? null;
            customerSbmSummary.age = Utils.getAge(dateOfBirth as string);

            const addresses = (eventPayload as SpenseDecryptedDataType22)?.data?.address;
            const { permanentAddress, presentAddress, pincode } = this.formatSpenseAddress(
              addresses as SpenseAddressDetailsType[],
            );
            Object.assign(customerSbmSummary, { permanentAddress, presentAddress, pincode });
            customerSbmSummary.gender = (eventPayload as SpenseDecryptedDataType22)?.data?.gender ?? undefined;
          }
          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE:
        case SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE:
          type = (eventPayload as SpenseDecryptedDataType22)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.cardIssuedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS:
          type = (eventPayload as SpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.virtualCardActivated = true;
            customerSbmSummary.cardActivationDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED:
          type = (eventPayload as SpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.cardClosed = true;
            customerSbmSummary.cardClosedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_BLOCK:
          type = (eventPayload as SpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.cardBlocked = true;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION:
          type = (eventPayload as SpenseDecryptedDataType36)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.statementGeneratedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();

            customerSbmSummary.billPaid = false;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE:
          type = (eventPayload as SpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.billingCycleChanged = true;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_SET_LIMIT:
          const cardControl = (customerSbmSummaryQueueLog.eventDetails?.event as SpenseDecryptedDataType27)?.data
            ?.limit_changes?.control;

          customerSbmSummary.domesticAtmEnabled = cardControl?.domestic?.atm?.enabled;
          customerSbmSummary.domesticPosEnabled = cardControl?.domestic?.pos?.enabled;
          customerSbmSummary.domesticOnlineEnabled = cardControl?.domestic?.online?.enabled;
          customerSbmSummary.domesticContactlessEnabled = cardControl?.domestic?.contactless?.enabled;
          customerSbmSummary.internationalAtmEnabled = cardControl?.international?.atm?.enabled;
          customerSbmSummary.internationalPosEnabled = cardControl?.international?.pos?.enabled;
          customerSbmSummary.internationalOnlineEnabled = cardControl?.international?.online?.enabled;
          customerSbmSummary.internationalContactlessEnabled = cardControl?.international?.contactless?.enabled;
          customerSbmSummary.internationalEnabled = cardControl?.international?.enabled;
          customerSbmSummary.dynamicCurrencyConversion = cardControl?.international?.dynamic_currency_convert;

          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED:
          status = (eventPayload as SpenseDecryptedDataType18)?.data?.status || null;
          if (status === SpenseWebhookEventStatusEnum.SUCCESS) {
            customerSbmSummary.fdSuccessDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY:
          type = (eventPayload as SpenseDecryptedDataType10)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS && existingCustomerSbmSummary?.fdSuccessDate) {
            customerSbmSummary.fdRefundDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
            customerSbmSummary.refundCount = existingCustomerSbmSummary?.refundCount
              ? existingCustomerSbmSummary.refundCount + 1
              : 1;
          }
          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP:
          type = (eventPayload as SpenseDecryptedDataType32)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.kycInitiatedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
            customerSbmSummary.vkycAttempt = existingCustomerSbmSummary?.vkycAttempt
              ? existingCustomerSbmSummary.vkycAttempt + 1
              : 1;
          }
          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS:
          type = (eventPayload as SpenseDecryptedDataType21)?.data?.type || null;
          status = (eventPayload as SpenseDecryptedDataType21)?.data?.status || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS && status === SpenseWebhookEventStatusEnum.SUCCESS) {
            customerSbmSummary.kycCompletedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_ONBOARDING_FD_CREATE:
          type = (eventPayload as SpenseDecryptedDataType23)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.fdCreatedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION:
          type = eventPayload?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.paymentOverdue = true;
          }
          break;
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_MASKED_CARD_NUMBER:
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_MASKED_CARD_NUMBER:
          const maskedCardId = eventPayload?.data?.masked_card_id;
          if (maskedCardId && (typeof maskedCardId === 'string' || typeof maskedCardId === 'number')) {
            const maskedCardIdStr = String(maskedCardId);
            if (maskedCardIdStr.length >= 4) {
              customerSbmSummary.cardLastFourDigits = maskedCardIdStr.slice(-4);
              await NovioUpiService.sendUpiCustomerDetailsToKafka({
                novioCode: customer.code,
                cardSummary: {
                  sbmStatus: 'CARD_ISSUED',
                  sbmCardNumber: maskedCardIdStr.slice(-4),
                },
              });
            }
          }
          break;
        default:
          Object.assign(customerSbmSummaryQueueLog, {
            processedAt: DateTime.now(),
            processed: true,
            error: false,
            remark: 'This Event is not handled in this queue',
          });

          await customerSbmSummaryQueueLog.save();
          return true;
      }

      const timelineType = this.getSbmCustomerSummaryTimelineType(event);

      if (timelineType) {
        await CustomerSbmSummaryTimeline.validateCreate({
          customerId,
          type: timelineType,
          event,
          customerSpenseTimelineId,
          createdAt: incomingCreatedAt ? incomingCreatedAt : eventReceivedDate ? eventReceivedDate : undefined,
        });
      }

      for (const [key, value] of Object.entries(customerSbmSummary)) {
        if (value !== null && value !== '' && value !== undefined) {
          const existingValue = existingCustomerSbmSummary
            ? existingCustomerSbmSummary?.[key as keyof typeof existingCustomerSbmSummary]
            : undefined;

          await CustomerSummaryHistory.validateCreate({
            customerId,
            event: customerSbmSummaryQueueLog.event,
            key,
            oldValue: existingValue?.toString(),
            newValue: value.toString(),
            customerSpenseTimelineId,
            source: CustomerSummaryHistorySourceEnum.SBM,
          });
        }
      }

      if (!existingCustomerSbmSummary) {
        customerSbmSummary.customerId = customerId;
        await CustomerSbmSummary.validateCreate(customerSbmSummary);
      } else {
        await CustomerSbmSummary.validateUpdate(existingCustomerSbmSummary.id, customerSbmSummary);
      }

      if (customerSpenseTimeline.eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS) {
        const sbmCustomerDetails = await SbmCustomerDetail.query()
          .where(SbmCustomerDetail.columnName('customerId'), customerId)
          .first();

        if (sbmCustomerDetails) {
          const cardActivationDate = incomingCreatedAt
            ? incomingCreatedAt?.toJSDate()
            : eventReceivedDate
            ? eventReceivedDate.toJSDate()
            : DateTime.local().toJSDate();
          await CredilioApiService.updateSBMAndDCBCardActivationDate(
            customerId,
            sbmCustomerDetails.credilioLeadId,
            cardActivationDate,
          );
        }
      }

      Object.assign(customerSpenseTimeline, {
        isSummaryProcessed: true,
      });

      await customerSpenseTimeline.save();

      Object.assign(customerSbmSummaryQueueLog, {
        processedAt: DateTime.now(),
        processed: true,
        error: false,
        status: SbmQueueStatusEnum.SUCCESS,
      });

      await customerSbmSummaryQueueLog.save();
      return true;
    } catch (error) {
      this.storeError(
        {
          customerSbmSummaryLogId: customerSbmSummaryQueueLog.id,
          customerSpenseTimelineId: customerSbmSummaryQueueLog.customerSpenseTimelineId,
        },
        error,
      );
      return false;
    }
  }

  public getSbmCustomerSummaryTimelineType(
    eventName: SpenseEventNamesEnum,
  ): CustomerSbmSummaryTimelineEnum | undefined {
    for (const [type, events] of Object.entries(SpenseWebhookEventTypeEnumMapping)) {
      if (events.includes(eventName)) {
        return type as CustomerSbmSummaryTimelineEnum;
      }
    }
    return undefined;
  }

  public formatSpenseAddress(addresses: SpenseAddressDetailsType[]): {
    permanentAddress: string;
    presentAddress: string;
    pincode: number | undefined;
  } {
    const getAddressLine = (address?: SpenseAddressDetailsType): string => {
      return [
        address?.address_line_1,
        address?.address_line_2,
        address?.address_line_3,
        address?.city,
        address?.state,
        address?.pincode,
        address?.country,
      ]
        .filter(Boolean)
        .join(', ');
    };

    const permanent = addresses.find((address) => address.category === 'PERMANENT');
    const communication = addresses.find((address) => address.category === 'COMMUNICATION') ?? permanent;
    const pincode = communication?.pincode ?? permanent?.pincode;

    const formattedPermanent = getAddressLine(permanent);
    const formattedCommunication = communication === permanent ? formattedPermanent : getAddressLine(communication);

    return {
      permanentAddress: formattedPermanent,
      presentAddress: formattedCommunication,
      pincode,
    };
  }
}

export default new CustomerSbmSummaryQueue();
