import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerDcbSummaryQueueLog from 'App/Models/CustomerDcbSummaryQueueLog';
import CustomerDcbSummaryTimeline from 'App/Models/CustomerDcbSummaryTimeline';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import CustomerService from 'App/Services/CustomerService';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import {
  DcbCustomerSummaryTimelineEnum,
  DcbQueueStatusEnum,
  DcbSpenseEventNameEnum,
  DcbSpenseWebhookEventTypeEnumMapping,
} from 'Contracts/enums/DcbSpense';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  CustomerSummaryHistorySourceEnum,
  SpenseEventNamesEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookEventStatusEnum,
} from 'Contracts/enums/SbmSpense';
import {
  DcbSpenseAddressDetailsType,
  DcbSpenseDecryptedDataType,
  DcbSpenseDecryptedDataType10,
  DcbSpenseDecryptedDataType18,
  DcbSpenseDecryptedDataType2,
  DcbSpenseDecryptedDataType21,
  DcbSpenseDecryptedDataType22,
  DcbSpenseDecryptedDataType23,
  DcbSpenseDecryptedDataType32,
  DcbSpenseDecryptedDataType33,
  DcbSpenseDecryptedDataType36,
} from 'Contracts/types/DcbSpense';
import { SpenseDecryptedDataType27 } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
import CredilioApiService from 'App/Libraries/CredilioApi';
import Customer from 'App/Models/Customer';
import NovioUpiService from 'App/Services/Upi/NovioUpiService';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

type PayloadType = { customerDcbSummaryLogId: number; dcbTimelineId?: number };

export type CustomerDcbSummaryProcessEventOptionsType = {
  customerId: number;
  dcbTimelineId: number;
  event: DcbSpenseEventNameEnum;
  eventDetails: DcbSpenseDecryptedDataType | Record<string, unknown>;
  eventReceivedDate?: DateTime;
  spenseWebhookLogId?: number;
  status: DcbQueueStatusEnum;
};

class CustomerDcbSummaryQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ customerDcbSummaryLogId, dcbTimelineId }: PayloadType, error: string): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.CUSTOMER_DCB_SUMMARY,
      status: 'error',
      error: { message: error },
    });

    if (dcbTimelineId) {
      await DcbTimeline.validateUpdate(dcbTimelineId, {
        isSummaryProcessed: false,
      });
    }

    await CustomerDcbSummaryQueueLog.validateUpdate(customerDcbSummaryLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error },
      status: DcbQueueStatusEnum.FAILED,
    });
  }

  public async send(options: CustomerDcbSummaryProcessEventOptionsType): Promise<void> {
    const customerDcbSummaryQueueLog = await CustomerDcbSummaryQueueLog.validateCreate(options);

    try {
      await this.add({
        customerDcbSummaryLogId: customerDcbSummaryQueueLog.id,
      });
    } catch (error) {
      await this.storeError(
        {
          customerDcbSummaryLogId: customerDcbSummaryQueueLog.id,
          dcbTimelineId: customerDcbSummaryQueueLog.dcbTimelineId,
        },
        error,
      );
    }
  }

  public async retry({ customerDcbSummaryLogId, dcbTimelineId }: PayloadType): Promise<void> {
    try {
      await this.add({ customerDcbSummaryLogId });
    } catch (error) {
      await this.storeError({ customerDcbSummaryLogId, dcbTimelineId }, error);
    }
  }

  public async process({ customerDcbSummaryLogId }: PayloadType): Promise<boolean> {
    const customerDcbSummaryLog = await CustomerDcbSummaryQueueLog.find(customerDcbSummaryLogId);
    if (customerDcbSummaryLog?.processed) {
      return true;
    }

    if (!customerDcbSummaryLog?.event) {
      return false;
    }

    try {
      const { customerId, event, eventDetails, dcbTimelineId } = customerDcbSummaryLog;
      const customer = await CustomerService.getCustomer({ customerId });
      const existingCustomerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId });
      const eventReceivedDate = DateTime.fromJSDate(new Date(String(customerDcbSummaryLog.eventReceivedDate)));

      const customerSpenseTimeline = await DcbTimeline.find(dcbTimelineId);

      if (!customerSpenseTimeline) {
        throw 'Customer Spense Timeline not found';
      }

      const customerDcbSummary: Partial<CustomerDcbSummary> = {
        referer: customer.referrer,
        utmSource: customer.utmSource,
        utmCampaign: customer.utmCampaign,
      };

      let type: string | null = null;
      let status: string | null = null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const eventPayload: any = eventDetails?.event;

      const eventCreationDate = (eventPayload as DcbSpenseDecryptedDataType2)?.created_at;

      const incomingCreatedAt =
        eventCreationDate && DateTime.fromISO(eventCreationDate).isValid
          ? DateTime.fromISO(eventCreationDate).setZone('utc')
          : eventCreationDate && DateTime.fromJSDate(new Date(eventCreationDate)).isValid
          ? DateTime.fromJSDate(new Date(eventCreationDate)).setZone('utc')
          : null;

      switch (event) {
        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE:
          type = (eventPayload as DcbSpenseDecryptedDataType22)?.data?.type ?? null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            const dateOfBirth = (eventPayload as DcbSpenseDecryptedDataType22)?.data?.dob ?? null;
            customerDcbSummary.age = Utils.getAge(dateOfBirth as string);

            const addresses = (eventPayload as DcbSpenseDecryptedDataType22)?.data?.address;
            const { permanentAddress, presentAddress, pincode } = this.formatDcbSpenseAddress(
              addresses as DcbSpenseAddressDetailsType[],
            );
            Object.assign(customerDcbSummary, { permanentAddress, presentAddress, pincode });
            customerDcbSummary.gender = (eventPayload as DcbSpenseDecryptedDataType22)?.data?.gender ?? undefined;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE:
          type = (eventPayload as DcbSpenseDecryptedDataType22)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.cardIssuedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS:
          type = (eventPayload as DcbSpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.virtualCardActivated = true;
            customerDcbSummary.cardActivationDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED:
          type = (eventPayload as DcbSpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.cardClosed = true;
            customerDcbSummary.cardClosedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_BLOCK:
          type = (eventPayload as DcbSpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.cardBlocked = true;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION:
          type = (eventPayload as DcbSpenseDecryptedDataType36)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.statementGeneratedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();

            customerDcbSummary.billPaid = false;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE:
          type = (eventPayload as DcbSpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.billingCycleChanged = true;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_SET_LIMIT:
          const cardControl = (customerDcbSummaryLog.eventDetails?.event as SpenseDecryptedDataType27)?.data
            ?.limit_changes?.control;

          customerDcbSummary.domesticAtmEnabled = cardControl?.domestic?.atm?.enabled;
          customerDcbSummary.domesticPosEnabled = cardControl?.domestic?.pos?.enabled;
          customerDcbSummary.domesticOnlineEnabled = cardControl?.domestic?.online?.enabled;
          customerDcbSummary.domesticContactlessEnabled = cardControl?.domestic?.contactless?.enabled;
          customerDcbSummary.internationalAtmEnabled = cardControl?.international?.atm?.enabled;
          customerDcbSummary.internationalPosEnabled = cardControl?.international?.pos?.enabled;
          customerDcbSummary.internationalOnlineEnabled = cardControl?.international?.online?.enabled;
          customerDcbSummary.internationalContactlessEnabled = cardControl?.international?.contactless?.enabled;
          customerDcbSummary.internationalEnabled = cardControl?.international?.enabled;
          customerDcbSummary.dynamicCurrencyConversion = cardControl?.international?.dynamic_currency_convert;
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED:
          status = (eventPayload as DcbSpenseDecryptedDataType18)?.data?.status || null;
          if (status === SpenseWebhookEventStatusEnum.SUCCESS) {
            customerDcbSummary.fdSuccessDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY:
          type = (eventPayload as DcbSpenseDecryptedDataType10)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS && existingCustomerDcbSummary?.fdSuccessDate) {
            customerDcbSummary.fdRefundDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
            customerDcbSummary.refundCount = existingCustomerDcbSummary?.refundCount
              ? existingCustomerDcbSummary.refundCount + 1
              : 1;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SETUP:
          type = (eventPayload as DcbSpenseDecryptedDataType32)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.kycInitiatedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
            customerDcbSummary.vkycAttempt = existingCustomerDcbSummary?.vkycAttempt
              ? existingCustomerDcbSummary.vkycAttempt + 1
              : 1;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS:
          type = (eventPayload as DcbSpenseDecryptedDataType21)?.data?.type || null;
          status = (eventPayload as DcbSpenseDecryptedDataType21)?.data?.status || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS && status === SpenseWebhookEventStatusEnum.SUCCESS) {
            customerDcbSummary.kycCompletedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_ONBOARDING_FD_CREATE:
          type = (eventPayload as DcbSpenseDecryptedDataType23)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.fdCreatedDate = incomingCreatedAt
              ? incomingCreatedAt?.toJSDate()
              : eventReceivedDate
              ? eventReceivedDate.toJSDate()
              : DateTime.local().toJSDate();
          }
          break;
        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION:
          type = eventPayload?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.paymentOverdue = true;
          }
          break;
        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_MASKED_CARD_NUMBER:
          const maskedCardId = eventPayload?.data?.masked_card_id;
          if (maskedCardId && (typeof maskedCardId === 'string' || typeof maskedCardId === 'number')) {
            const maskedCardIdStr = String(maskedCardId);
            if (maskedCardIdStr.length >= 2) {
              customerDcbSummary.cardLastFourDigits = maskedCardIdStr.slice(-4);
              await NovioUpiService.sendUpiCustomerDetailsToKafka({
                novioCode: customer.code,
                cardSummary: {
                  dcbStatus: 'CARD_ISSUED',
                  dcbCardNumber: maskedCardIdStr.slice(-4),
                },
              });
            }
          }
          break;
        default:
          Object.assign(customerDcbSummaryLog, {
            processedAt: DateTime.now(),
            processed: true,
            error: false,
            remark: 'This Event is not handled in this queue',
          });

          await customerDcbSummaryLog.save();
          return true;
      }

      const timelineType = this.getDcbCustomerSummaryTimelineType(event);

      if (timelineType) {
        await CustomerDcbSummaryTimeline.validateCreate({
          customerId,
          type: timelineType,
          event,
          dcbTimelineId,
          createdAt: incomingCreatedAt ? incomingCreatedAt : eventReceivedDate ? eventReceivedDate : undefined,
        });
      }

      for (const [key, value] of Object.entries(customerDcbSummary)) {
        if (value !== null && value !== '' && value !== undefined) {
          const existingValue = existingCustomerDcbSummary
            ? existingCustomerDcbSummary?.[key as keyof typeof existingCustomerDcbSummary]
            : undefined;

          await CustomerSummaryHistory.validateCreate({
            customerId,
            event: customerDcbSummaryLog.event,
            key,
            oldValue: existingValue?.toString(),
            newValue: value.toString(),
            dcbTimelineId,
            source: CustomerSummaryHistorySourceEnum.DCB,
          });
        }
      }

      if (!existingCustomerDcbSummary) {
        customerDcbSummary.customerId = customerId;
        await CustomerDcbSummary.validateCreate(customerDcbSummary);
      } else {
        await CustomerDcbSummary.validateUpdate(existingCustomerDcbSummary.id, customerDcbSummary);
      }

      if (customerDcbSummary.cardClosed && !customer.sbmVersion) {
        await Customer.validateUpdate(customerId, {
          sbmVersion: SbmVersionEnum.SMT,
        });
      }

      if (customerSpenseTimeline.eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS) {
        const dcbCustomerDetails = await DcbCustomerDetail.query()
          .where(DcbCustomerDetail.columnName('customerId'), customerId)
          .first();

        if (dcbCustomerDetails) {
          const cardActivationDate = incomingCreatedAt
            ? incomingCreatedAt?.toJSDate()
            : eventReceivedDate
            ? eventReceivedDate.toJSDate()
            : DateTime.local().toJSDate();
          await CredilioApiService.updateSBMAndDCBCardActivationDate(
            customerId,
            dcbCustomerDetails.credilioLeadId,
            cardActivationDate,
          );
        }
      }

      Object.assign(customerSpenseTimeline, {
        isSummaryProcessed: true,
      });

      await customerSpenseTimeline.save();

      Object.assign(customerDcbSummaryLog, {
        processedAt: DateTime.now(),
        processed: true,
        error: false,
        status: DcbQueueStatusEnum.SUCCESS,
      });

      await customerDcbSummaryLog.save();
      return true;
    } catch (error) {
      this.storeError(
        {
          customerDcbSummaryLogId: customerDcbSummaryLog.id,
          dcbTimelineId: customerDcbSummaryLog.dcbTimelineId,
        },
        error,
      );
      return false;
    }
  }

  public getDcbCustomerSummaryTimelineType(
    eventName: DcbSpenseEventNameEnum,
  ): DcbCustomerSummaryTimelineEnum | undefined {
    for (const [type, events] of Object.entries(DcbSpenseWebhookEventTypeEnumMapping)) {
      if (events.includes(eventName)) {
        return type as DcbCustomerSummaryTimelineEnum;
      }
    }
    return undefined;
  }

  public formatDcbSpenseAddress(addresses: DcbSpenseAddressDetailsType[]): {
    permanentAddress: string;
    presentAddress: string;
    pincode: number | undefined;
  } {
    const getAddressLine = (address?: DcbSpenseAddressDetailsType): string => {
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

export default new CustomerDcbSummaryQueue();
