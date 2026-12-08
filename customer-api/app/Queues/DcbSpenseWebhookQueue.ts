import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import CredilioApi from 'App/Libraries/CredilioApi';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Customer from 'App/Models/Customer';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import DcbWebhookLog from 'App/Models/DcbWebhookLog';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import {
  DcbCreditCardVariantCategoryMapping,
  DcbSpenseOnboardingEventMapping,
  DcbSummaryEvents,
  DcbTransactionLedgerEvents,
} from 'Contracts/constants/DcbSpense';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import {
  DcbCustomerStatusEnum,
  DcbCustomerSubStatusEnum,
  DcbQueueStatusEnum,
  DcbSpenseEventCategoryEnum,
  DcbSpenseEventNameEnum,
  DcbSpenseEventUserCategoryEnum,
  DcbSpenseWebhookEventDataCodeEnum,
  DcbSpenseWebhookEventDataTypeEnum,
  DcbSpenseWebhookEventStatusEnum,
  DcbSpenseWebhookTransactionEventEnum,
} from 'Contracts/enums/DcbSpense';
import { LenderEnum } from 'Contracts/enums/Lender';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  DcbSpenseDecryptedDataType,
  DcbSpenseDecryptedDataType1,
  DcbSpenseDecryptedDataType30,
  DcbSpenseDecryptedDataType31,
  DcbSpenseDecryptedDataType32,
  DcbSpenseDecryptedDataType8,
  DcbSpenseDecryptedDropoffEventDataType,
  DcbSpenseWebookEventAttributeType,
} from 'Contracts/types/DcbSpense';
import {
  DcbSpenseDecryptedDataType10,
  DcbSpenseDecryptedDataType18,
  DcbSpenseDecryptedDataType20,
  DcbSpenseDecryptedDataType21,
  DcbSpenseDecryptedDataType22,
  DcbSpenseDecryptedDataType24,
  DcbSpenseDecryptedDataType25,
  DcbSpenseDecryptedDataType26,
  DcbSpenseDecryptedDataType28,
  DcbSpenseDecryptedDataType29,
  DefaultDecryptedDataEventType,
} from 'Contracts/types/DcbSpense';
import _ from 'lodash';
import { DateTime } from 'luxon';
import MixPanelQueue from './MixPanelQueue';
import { SpenseDecryptedDropoffEventDataType } from 'Contracts/types/Spense';
import AppsFlyerQueue from './AppsFlyerQueue';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import EventActionMappingService from 'App/Services/EventActionMappingService';
import CustomerDcbSummaryQueue from './CustomerDcbSummaryQueue';
import DcbCustomerOnboardingSummaryService from 'App/Services/DcbCustomerOnboardingSummaryService';
import CreditCardLeadService from 'App/Services/CreditCardLeadService';
import DcbEncryptionDecryption from 'App/Libraries/DcbSpense/Utils/DcbEncryptionDecryption';
import ReferEarnService from 'App/Services/ReferEarnService';
import FirebaseAnalyticsQueue from './FirebaseAnalyticsQueue';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import { CreditCardJourneyTypeEnum } from 'Contracts/enums/Customer';
import GoogleAdsConversionsEventLog from 'App/Models/GoogleAdsConversionsEventLog';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import OliveUpiService from 'App/Services/OliveUpiService';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

type PayloadType = { dcbWebhookLogId: number };

class DcbSpenseWebhookQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ dcbWebhookLogId }: PayloadType, error: string): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.DCB_SPENSE_WEBHOOK,
      status: 'error',
      error: { message: error },
    });

    await DcbWebhookLog.validateUpdate(dcbWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send({ dcbWebhookLogId }: { dcbWebhookLogId: number }): Promise<void> {
    try {
      await this.add({ dcbWebhookLogId });
    } catch (error) {
      await this.storeError({ dcbWebhookLogId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ dcbWebhookLogId }: PayloadType): Promise<boolean> {
    try {
      const webhookData = await DcbWebhookLog.find(dcbWebhookLogId);
      if (webhookData?.processed) {
        return true;
      }
      if (!webhookData?.response || Utils.isEmptyObject(webhookData.response) || !webhookData.response.encrypted) {
        throw 'Spense Encrypted Response not found';
      }

      const decryptedWebhookData =
        (webhookData.decryptedResponse as DcbSpenseDecryptedDataType) ??
        DcbEncryptionDecryption.decryptWebhook(webhookData.response?.encrypted as string);

      MonitoringService.logMetric({
        code: MonitoringCode.DCB_SPENSE_WEBHOOK,
        status: 'success',
        payload: decryptedWebhookData,
      });

      let customer;
      if (decryptedWebhookData?.context?.attributes?.customerId) {
        customer = await Customer.findOneBy({ code: decryptedWebhookData.context.attributes.customerId });
      }
      await DcbWebhookLog.updateOneBy(
        { id: dcbWebhookLogId },
        { customerId: customer?.id, decryptedResponse: decryptedWebhookData },
      );
      if (!customer) {
        throw 'Customer not found';
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let timeLineData: any = {};
      const eventName = decryptedWebhookData.event?.name?.toUpperCase() as DcbSpenseEventNameEnum;
      if (DcbSpenseOnboardingEventMapping[eventName]) {
        timeLineData = await this.processOnboardingEvents(customer, decryptedWebhookData, dcbWebhookLogId);
      } else {
        timeLineData = await this.processUnmappedOnboardingEvents(customer, decryptedWebhookData);
      }

      await EventActionMappingService.storeEventActionMappingForCustomer({
        response: decryptedWebhookData,
        customerId: customer.id,
        lenderId: LenderEnum.DCB_NOVIO,
      });

      const dcbtimeline = await DcbTimeline.validateCreate({
        customerId: customer.id,
        response: decryptedWebhookData,
        ...timeLineData,
      });

      if (
        [
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
        ].includes(eventName)
      ) {
        await CustomerDcbSummaryQueue.send({
          customerId: dcbtimeline.customerId,
          event: dcbtimeline.eventName as DcbSpenseEventNameEnum,
          eventDetails: dcbtimeline.response,
          eventReceivedDate: dcbtimeline.createdAt,
          dcbTimelineId: dcbtimeline.id,
          status: DcbQueueStatusEnum.QUEUED,
        });
      }

      let eventActionMapping;
      const isVKycSuccess = [
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_FD_CREATE,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS,
      ].includes(eventName);
      if (!isVKycSuccess) {
        eventActionMapping = await EventActionMappingService.getEventActionMappingByWebhookData({
          response: decryptedWebhookData,
          lenderId: LenderEnum.DCB_NOVIO,
        });
      }

      if (
        isVKycSuccess ||
        [
          'BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON',
          'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS',
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR,
        ].includes(eventName) ||
        (eventActionMapping &&
          ['complete video kyc', 'video kyc failed'].includes(eventActionMapping?.header?.text?.toLowerCase()))
      ) {
        await DcbCustomerOnboardingSummaryService.storeOrUpdateOnboardingSummary(customer.id, decryptedWebhookData);
      }

      await DcbWebhookLog.updateOneBy(
        { id: dcbWebhookLogId },
        {
          customerId: customer.id,
          processedAt: DateTime.local().toUTC(),
          processed: true,
          error: false,
          remark: timeLineData?.isCustomerPermanentRejected
            ? 'Customer is hard rejected, cannot process further events'
            : undefined,
        },
      );
      return true;
    } catch (error) {
      await this.storeError({ dcbWebhookLogId }, Utils.collectionToString(error.messages || error.message || error));
      return false;
    }
  }

  private deriveRejectionRemark(
    eventName: DcbSpenseEventNameEnum,
    event: DcbSpenseDecryptedDataType['event'],
  ): string | undefined {
    const data = (event?.data ?? {}) as Record<string, string | undefined>;
    const isFailure = data.status === DcbSpenseWebhookEventStatusEnum.FAILURE;
    const isErrorType = data.type === DcbSpenseWebhookEventDataTypeEnum.ERROR;

    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON) {
      return data.reason || data.message;
    }
    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS && isErrorType) {
      return data.message;
    }
    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED && isFailure) {
      return data.error_description || data.description;
    }
    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_FAILURE) {
      return data.error_description;
    }
    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_FUNDING_ACCOUNT_INPUT && isErrorType) {
      return data.reason || data.message;
    }
    return undefined;
  }

  private async processOnboardingEvents(
    customer: Customer,
    webhookData: DcbSpenseDecryptedDataType,
    spenseWebhookLogId: number,
  ): Promise<
    | {
        status: DcbCustomerStatusEnum;
        subStatus?: DcbCustomerSubStatusEnum | null;
        eventName: DcbSpenseEventNameEnum;
        eventCategory?: DcbSpenseEventCategoryEnum;
        isCustomerPermanentRejected?: boolean;
      }
    | {
        eventName: DcbSpenseEventNameEnum;
        eventCategory?: DcbSpenseEventCategoryEnum;
        isCustomerPermanentRejected?: boolean;
      }
  > {
    try {
      const eventName: DcbSpenseEventNameEnum = webhookData.event?.name?.toUpperCase() as DcbSpenseEventNameEnum;
      const eventCategory = DcbSummaryEvents.includes(eventName)
        ? DcbSpenseEventCategoryEnum.SUMMARY
        : DcbTransactionLedgerEvents.includes(eventName)
        ? DcbSpenseEventCategoryEnum.TRANSACTION_LEDGER
        : undefined;

      const statusSubStatusMapping = await this.getEventStatusMapping(eventName, webhookData);
      const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
      const dcbCustomerSummary = await CustomerDcbSummary.findOneBy({ customerId: customer.id });

      if (!dcbCustomerDetail) {
        throw new Error('Dcb Customer Detail not found');
      }

      if (!statusSubStatusMapping?.length) {
        throw new Error('Mapping for status not found');
      }

      let selectedStatusSubStatusMapping = statusSubStatusMapping[0];

      if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE,
        ].includes(eventName)
      ) {
        if (webhookData?.event?.data?.message) {
          selectedStatusSubStatusMapping =
            statusSubStatusMapping.find(
              (mapping) => mapping?.eventMessage?.toLowerCase() === webhookData?.event?.data?.message?.toLowerCase(),
            ) || selectedStatusSubStatusMapping;
        }
      }

      // Handle special events that need early return
      if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
        ].includes(eventName)
      ) {
        const eventData = {
          customerId: customer.id,
          webhookName: eventName,
        };

        const eventWebhookData = this.mapKeyWithValue(webhookData);

        if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK) {
          Object.assign(eventWebhookData, {
            customerId: (webhookData?.event as DcbSpenseDecryptedDataType8)?.data?.customer_id || null,
          });
        } else if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD) {
          const thresholdValue = (webhookData?.event as DcbSpenseDecryptedDataType31)?.data?.threshold || 0;
          const oldThreshold = dcbCustomerDetail.creditCardThreshold || 0;
          await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
            creditCardThreshold: thresholdValue as number,
            meta: Object.assign({}, dcbCustomerDetail.meta, {
              initialFdAmount: dcbCustomerDetail.meta?.initialFdAmount ?? String(thresholdValue),
            }),
          });

          if (dcbCustomerDetail.cardIssued && !oldThreshold) {
            await ReferEarnService.onCardIssued({
              refereeId: customer.id,
              lender: LenderEnum.DCB_NOVIO,
              lenderLeadId: dcbCustomerDetail.id,
            });
            await AppsFlyerQueue.send(
              Object.assign({}, eventData, {
                webhookData: eventWebhookData,
                step: AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK,
                eventName: AppsFlyerEventEnum.APF_DCB_ONBOARDING_FD_PAYMENT_DONE,
                eventCurrency: 'INR',
                afRevenue: thresholdValue as number,
              }),
            );

            await FirebaseAnalyticsQueue.send(
              Object.assign({}, eventData, {
                webhookData: eventWebhookData,
                step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
                eventCurrency: 'INR',
                afRevenue: thresholdValue,
                eventName: FirebaseAnalyticsEventEnum.FB_ONBOARDING_FD_PAYMENT_DONE,
              }),
            );
          }

          if (!oldThreshold && thresholdValue) {
            await CredilioApi.updateSpenseFdAmount(
              customer.id,
              dcbCustomerDetail.credilioLeadId,
              thresholdValue as number,
            );
          }

          Object.assign(eventWebhookData, {
            type: webhookData?.event?.data?.type || null,
            message: webhookData?.event?.data?.message || null,
            value: (webhookData?.event as DcbSpenseDecryptedDataType31)?.data?.value || null,
            threshold: (webhookData?.event as DcbSpenseDecryptedDataType31)?.data?.threshold || null,
          });
        } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY) {
          Object.assign(eventData, {
            journeyType: webhookData.context?.attributes?.journeyType,
          });

          Object.assign(eventWebhookData, {
            code: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.code || null,
            type: webhookData?.event?.data?.type || null,
            message: webhookData?.event?.data?.message || null,
            spenseCreatedAt: webhookData?.event?.created_at || null,
          });
        }
        if (selectedStatusSubStatusMapping.cleverTapEventName) {
          await CleverTapQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
              step: CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.cleverTapEventName,
            }),
          );
        }

        if (selectedStatusSubStatusMapping.appsFlyerEventName) {
          await AppsFlyerQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
              step: AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
            }),
          );
        }
        if (selectedStatusSubStatusMapping.firebaseEventName) {
          await FirebaseAnalyticsQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
              step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.firebaseEventName as FirebaseAnalyticsEventEnum,
            }),
          );
        }

        if (selectedStatusSubStatusMapping.mixPanelEventName) {
          await MixPanelQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
              step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.mixPanelEventName,
            }),
          );
        }

        await DcbWebhookLog.updateOneBy(
          { id: spenseWebhookLogId },
          {
            customerId: customer.id,
            processedAt: DateTime.local().toUTC(),
            processed: true,
            remark: 'Cannot update status for this event',
          },
        );

        const isCustomerPermanentRejected = dcbCustomerSummary?.isPermanentRejected;

        return { eventName, eventCategory, isCustomerPermanentRejected };
      }

      // Handle VKYC_STATUS special events (CleverTap/Mixpanel for VKYC completion)
      if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const transactionEventsData = (webhookData?.event as DcbSpenseDecryptedDataType26)?.data?.info
          ?.transaction_events?.data;
        const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
        const linkExpiryTimestamp = (webhookData.event as DcbSpenseDecryptedDataType26)?.data.info?.weblink
          ?.linkExpiryTimestamp;
        const kycStatus = (webhookData.event as DcbSpenseDecryptedDataType21)?.data?.status;

        const eventData = {
          customerId: customer.id,
          webhookName: eventName,
          aadhaarExpiryBasisKarza: linkExpiryTimestamp
            ? DateTime.fromISO(linkExpiryTimestamp as string).isValid
              ? DateTime.fromISO(linkExpiryTimestamp as string)
                  .setZone('Asia/Kolkata')
                  .toISO()
              : DateTime.fromSeconds(linkExpiryTimestamp as number).isValid
              ? DateTime.fromSeconds(linkExpiryTimestamp as number)
                  .setZone('Asia/Kolkata')
                  .toISO()
              : null
            : null,
        };

        // Send VKYC completion events for specific statuses
        if (
          latestTransactionEvent?.event === DcbSpenseWebhookTransactionEventEnum.CALL_COMPLETED ||
          kycStatus === DcbSpenseWebhookEventStatusEnum.AGENT_SUCCESS ||
          kycStatus === DcbSpenseWebhookEventStatusEnum.FAILURE
        ) {
          await CleverTapQueue.send(
            Object.assign({}, eventData, {
              webhookData: {} as DcbSpenseWebookEventAttributeType,
              step: CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK,
              eventName: CleverTapEventEnum.VKYC_CUSTOMER_COMPLETED,
            }),
          );
          await MixPanelQueue.send(
            Object.assign({}, eventData, {
              webhookData: {} as DcbSpenseWebookEventAttributeType,
              step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
              eventName: MixPanelEventsEnum.VKYC_CUSTOMER_COMPLETED,
            }),
          );
        }
      }

      // Handle AADHAAR event meta update
      if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR) {
        const dcbCustomerMeta = { ...dcbCustomerDetail?.meta, isAadharCompleted: true };
        await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
          meta: dcbCustomerMeta,
        });
      }

      const incomingCreatedAt =
        webhookData.event?.created_at && DateTime.fromISO(webhookData.event.created_at).isValid
          ? DateTime.fromISO(webhookData.event.created_at).setZone('utc').plus(Utils.IST_OFFSET)
          : webhookData.event?.created_at && DateTime.fromJSDate(new Date(webhookData.event.created_at)).isValid
          ? DateTime.fromJSDate(new Date(webhookData.event.created_at)).setZone('utc').plus(Utils.IST_OFFSET)
          : null;

      const cardId = (webhookData.event as DcbSpenseDecryptedDataType24)?.data?.card_id
        ? String((webhookData.event as DcbSpenseDecryptedDataType24).data.card_id)
        : undefined;

      const bankApplicationReferenceNo = [DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(eventName)
        ? // TODO: ask, what to use as bankApplicationReferenceNo.
          {
            bankApplicationReferenceNo: Utils.uniqueString(),
            cardId,
          }
        : {};

      const entityId = [DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(eventName)
        ? (webhookData.event as DcbSpenseDecryptedDataType24)?.data?.customer_id
        : null;

      if (entityId) {
        await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
          entityId,
        });
      }

      if (
        !dcbCustomerDetail?.cardIssued &&
        selectedStatusSubStatusMapping.status !== DcbCustomerStatusEnum.CARD_TRACKING
      ) {
        const existingCreatedAt = dcbCustomerDetail?.dcbSpenseCreatedAt
          ? DateTime.fromJSDate(new Date(dcbCustomerDetail.dcbSpenseCreatedAt as unknown as string))
          : null;

        let canUpdateLeadStatus = true;
        if (incomingCreatedAt && existingCreatedAt) {
          canUpdateLeadStatus = incomingCreatedAt > existingCreatedAt;
        }

        if (
          dcbCustomerDetail.cardIssued ||
          selectedStatusSubStatusMapping.status === DcbCustomerStatusEnum.CARD_TRACKING ||
          dcbCustomerSummary?.isPermanentRejected
        ) {
          canUpdateLeadStatus = false;
        }

        if (canUpdateLeadStatus) {
          await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
            status: selectedStatusSubStatusMapping.status as DcbCustomerStatusEnum,
            subStatus: selectedStatusSubStatusMapping.subStatus,
            ...bankApplicationReferenceNo,
            dcbSpenseCreatedAt: incomingCreatedAt,
          });
        }

        if (
          (webhookData.event as DcbSpenseDecryptedDataType10).data?.code ===
            DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS &&
          webhookData.event.data?.type === 'success'
        ) {
          const aadhaarValidationTime = webhookData?.event?.created_at
            ? DateTime.fromISO(webhookData.event.created_at).isValid
              ? DateTime.fromISO(webhookData.event.created_at).setZone('Asia/Kolkata')
              : DateTime.fromJSDate(new Date(webhookData.event.created_at)).setZone('Asia/Kolkata')
            : null;
          if (aadhaarValidationTime) {
            const aadhaarExpiry = aadhaarValidationTime.plus({ hours: 72 }).toISO();
            if (dcbCustomerDetail) {
              const meta = Object.assign({}, dcbCustomerDetail?.meta, {
                aadhaarExpiryDate: aadhaarExpiry,
              });
              await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
                meta,
              });
            }
          }
        }

        if (!dcbCustomerDetail?.cardIssued) {
          const updateStatusResponse = await CredilioApi.updateDcbApplicationStatus(
            customer.id,
            dcbCustomerDetail.credilioLeadId,
            {
              current: selectedStatusSubStatusMapping.status,
              subStatus: selectedStatusSubStatusMapping.subStatus
                ? selectedStatusSubStatusMapping.displaySubStatus
                : null,
              ...bankApplicationReferenceNo,
              spenseCreatedAt: incomingCreatedAt?.toISO(),
              canUpdateLeadStatus,
              fdAmount: dcbCustomerDetail?.creditCardThreshold,
              aadhaarExpiryDate: dcbCustomerDetail?.meta?.aadhaarExpiryDate,
              ...(dcbCustomerDetail?.meta?.fdApplicationFlow
                ? { fdApplicationFlow: dcbCustomerDetail?.meta.fdApplicationFlow }
                : {}),
              remark: this.deriveRejectionRemark(eventName, webhookData.event),
            },
          );

          if (updateStatusResponse?.success && updateStatusResponse?.data) {
            await CreditCardLeadService.updateLeadTrackingMeta(
              'dcb',
              customer.id,
              (updateStatusResponse.data ?? {}) as Record<string, unknown>,
            );
          }
        }
      }

      if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE && dcbCustomerDetail?.creditCardThreshold) {
        await ReferEarnService.onCardIssued({
          refereeId: customer.id,
          lender: LenderEnum.DCB_NOVIO,
          lenderLeadId: dcbCustomerDetail.id,
        });
      }

      if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS) {
        await OliveUpiService.enableCustomerUpi(customer);
      }

      if (
        eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE &&
        selectedStatusSubStatusMapping.status === DcbCustomerStatusEnum.CARD_ISSUED &&
        dcbCustomerDetail.status !== DcbCustomerStatusEnum.CARD_ISSUED
      ) {
        await DcbCustomerDetail.updateOneBy(
          { customerId: customer.id },
          {
            cardIssued: true,
            status: selectedStatusSubStatusMapping.status,
            subStatus: selectedStatusSubStatusMapping.subStatus,
            cardIssuedDate: DateTime.local().toISO() as string,
          },
        );

        if (customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink && customer.creditCardJourneyType) {
          await Customer.updateOneBy({ id: customer.id }, { creditCardJourneyType: CreditCardJourneyTypeEnum.DCB });
        }
      }

      const eventData = {
        customerId: customer.id,
        webhookName: eventName,
        journeyType: webhookData.context?.attributes?.journeyType,
      };

      // eslint-disable-next-line prefer-const
      let eventWebhookData = {};

      if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY) {
        Object.assign(eventData, {
          journeyType: webhookData.context?.attributes?.journeyType,
        });

        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.code || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          spenseCreatedAt: webhookData?.event?.created_at || null,
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_ACCOUNT,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_APPLICATION,
        ].includes(eventName)
      ) {
        const isAccountEvent = eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_ACCOUNT;
        let dcbCustomerDetailPayload = {};
        const eventData = webhookData.event as DcbSpenseDecryptedDataType1;
        if (
          isAccountEvent &&
          eventData.data.card_category &&
          eventData?.data?.type?.toLowerCase() === DcbSpenseWebhookEventDataTypeEnum.SUCCESS
        ) {
          const dcbCreditCardCategoryMap = DcbCreditCardVariantCategoryMapping?.[dcbCustomerDetail.creditCardVariant];
          if (dcbCreditCardCategoryMap !== eventData.data.card_category) {
            const creditCardVariant =
              eventData.data.card_category === DcbSpenseEventUserCategoryEnum.PLATINUM
                ? SecuredCreditCardVariantEnum.DCB_PLATINUM
                : SecuredCreditCardVariantEnum.DCB_SELECT;

            await Promise.all([
              MixPanelQueue.send({
                customerId: dcbCustomerDetail.customerId,
                step: MixPanelEventsEnum.DCB_VARIANT_UPDATE,
                eventName: MixPanelEventsEnum.DCB_LEAD_SOURCE,
                dcbCardVariant: creditCardVariant,
              }),
              CleverTapQueue.send({
                customerId: dcbCustomerDetail.customerId,
                step: CleverTapEventEnum.DCB_VARIANT_UPDATE,
                eventName: CleverTapEventEnum.DCB_LEAD_SOURCE,
                dcbCardVariant: creditCardVariant,
              }),
            ]);

            await CredilioApi.updateDcbCreditCard(dcbCustomerDetail.customerId, dcbCustomerDetail.credilioLeadId, {
              creditCardVariant,
            });

            dcbCustomerDetailPayload = Object.assign(dcbCustomerDetailPayload, { creditCardVariant });
            Object.assign(eventWebhookData, { dcb_card_variant: creditCardVariant });
          }
        }
        const fdApplicationFlow = isAccountEvent ? 'FD, Form, VKYC' : 'Default';

        if (!dcbCustomerDetail.meta?.fdApplicationFlow && dcbCustomerDetail.meta?.isAadharCompleted) {
          const meta = Object.assign({}, dcbCustomerDetail.meta, { fdApplicationFlow: fdApplicationFlow });
          dcbCustomerDetailPayload = Object.assign(dcbCustomerDetailPayload, { meta });

          Object.assign(eventWebhookData, {
            fd_application_flow: fdApplicationFlow,
          });
        }

        if (Object.values(dcbCustomerDetailPayload).length) {
          await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, dcbCustomerDetailPayload);
        }

        Object.assign(eventWebhookData, {
          ...(isAccountEvent && {
            fd_amount_selected: (webhookData.event as DefaultDecryptedDataEventType)?.data?.type,
          }),
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_EMAIL_INPUT,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_EMAIL,
        ].includes(eventName as DcbSpenseEventNameEnum)
      ) {
        Object.assign(eventWebhookData, {
          email: webhookData.context.email,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_NOMINEE) {
        Object.assign(eventWebhookData, {
          nominee_status:
            String(webhookData.event?.data?.message).toLowerCase() === 'nominee was updated'
              ? 'updated'
              : 'not updated',
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_WEBLINK) {
        Object.assign(eventWebhookData, {
          vkyc_link: (webhookData?.event as DcbSpenseDecryptedDataType20)?.data?.url || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const transactionEventsData = (webhookData?.event as DcbSpenseDecryptedDataType26)?.data?.info
          ?.transaction_events?.data;
        const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
        const linkExpiryTimestamp = (webhookData.event as DcbSpenseDecryptedDataType26)?.data.info?.weblink
          ?.linkExpiryTimestamp;

        Object.assign(eventWebhookData, {
          vkyc_status: webhookData?.event?.data?.type || null,
          sub_status: selectedStatusSubStatusMapping.displaySubStatus ?? '',
          agent_status: latestTransactionEvent?.data?.agentStatus || null,
          agent_remarks: latestTransactionEvent?.data?.agentRemarks || null,
          aadhaarExpiryBasisKarza: linkExpiryTimestamp
            ? DateTime.fromISO(linkExpiryTimestamp as string).isValid
              ? DateTime.fromISO(linkExpiryTimestamp as string).setZone('Asia/Kolkata')
              : DateTime.fromSeconds(linkExpiryTimestamp as number).isValid
              ? DateTime.fromSeconds(linkExpiryTimestamp as number).setZone('Asia/Kolkata')
              : null
            : null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE) {
        const addresses = (webhookData?.event as DcbSpenseDecryptedDataType22)?.data?.address;

        Object.assign(eventWebhookData, {
          cif_status: webhookData?.event?.data?.type || null,
          dob: (webhookData?.event as DcbSpenseDecryptedDataType22)?.data?.dob || null,
          current_city: addresses?.find((address) => address.category === 'COMMUNICATION')?.city,
          permanent_city: addresses?.find((address) => address.category === 'PERMANENT')?.city,
          gender: (webhookData?.event as DcbSpenseDecryptedDataType22)?.data?.gender || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_SUCCESS,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_FAILURE,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_BILLING_CYCLE_INITIATED,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_BLOCK,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_INVALID_ACTIVATION_CODE,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_REQUEST,
        ].includes(eventName as DcbSpenseEventNameEnum)
      ) {
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED) {
        Object.assign(eventWebhookData, {
          status: (webhookData?.event as SpenseDecryptedDropoffEventDataType)?.data?.status || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDropoffEventDataType)?.data?.code || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.code || null,
          type: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.type || null,
          status: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.status || null,
          message: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.message || null,
        });
      } else if ([DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR].includes(eventName)) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.code || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          spenseCreatedAt: webhookData?.event?.created_at || null,
        });
        if (DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR === eventName) {
          const aadhaarValidationTime = webhookData?.event?.created_at
            ? DateTime.fromISO(webhookData.event.created_at).isValid
              ? DateTime.fromISO(webhookData.event.created_at).setZone('Asia/Kolkata')
              : DateTime.fromJSDate(new Date(webhookData.event.created_at)).setZone('Asia/Kolkata')
            : DateTime.now();
          if (aadhaarValidationTime) {
            const vkycEndTime = aadhaarValidationTime.plus({ hours: 72 }).toISO();
            Object.assign(eventWebhookData, {
              vkycEndTime,
            });
          }
        }
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_NAME_MATCH,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_STATE_CHECK,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_DISTRICT_CHECK,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_PINCODE_CHECK,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_AGE_CHECK,
        ].includes(eventName)
      ) {
        Object.assign(eventWebhookData, {
          status: (webhookData.event as DcbSpenseDecryptedDropoffEventDataType)?.data?.status || null,
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS,
          DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
        ].includes(eventName)
      ) {
        Object.assign(eventWebhookData, {
          status: (webhookData.event as DcbSpenseDecryptedDataType18)?.data?.status || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_UTILIZATION) {
        const usageStr = (webhookData?.event as DcbSpenseDecryptedDataType25)?.data?.usage;
        const usage = usageStr ? parseFloat(usageStr.replace('%', '')) : null;
        await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
          creditCardUtilization: usage as number,
        });
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          usage: (webhookData?.event as DcbSpenseDecryptedDataType25)?.data?.usage || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED) {
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          payment_method: (webhookData?.event as DcbSpenseDecryptedDataType28)?.data?.payment_method || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_NOT_ACTIVATED) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType29)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          days: (webhookData?.event as DcbSpenseDecryptedDataType29)?.data?.days || null,
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE,
        ].includes(webhookData.event.name as DcbSpenseEventNameEnum)
      ) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType10)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          type: webhookData?.event?.data?.type || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_PAYMENT_STATUS) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType30)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          transaction_status: (webhookData.event as DcbSpenseDecryptedDataType30)?.data?.transaction_status || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAN_INPUT) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as DcbSpenseDecryptedDataType32)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          attempt: (webhookData.event as DcbSpenseDecryptedDataType32)?.data?.attempt || null,
        });
      } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SETUP) {
        Object.assign(eventWebhookData, {
          attempt: (webhookData?.event as DcbSpenseDecryptedDataType32)?.data?.attempt || null,
        });
      } else if (
        [
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_RETAIN_OTP,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_APPROVED,
          DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
        ].includes(eventName)
      ) {
        if (DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST) {
          await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
            creditCardClosureInitiated: true,
            creditCardClosureWithdraw: false,
            creditCardClosureInitiatedAt: incomingCreatedAt ?? DateTime.now(),
          });
        }
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });
      }

      if (eventName !== DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const webhookDataAttributes = this.mapKeyWithValue(webhookData);
        Object.assign(eventWebhookData, webhookDataAttributes);
      }

      if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE && dcbCustomerDetail?.creditCardThreshold) {
        await AppsFlyerQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData,
            step: AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK,
            eventName: AppsFlyerEventEnum.APF_DCB_ONBOARDING_FD_PAYMENT_DONE,
            eventCurrency: 'INR',
            afRevenue: dcbCustomerDetail?.creditCardThreshold || 0,
          }),
        );

        await FirebaseAnalyticsQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData,
            step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
            eventCurrency: 'INR',
            afRevenue: dcbCustomerDetail?.creditCardThreshold || 0,
            eventName: FirebaseAnalyticsEventEnum.FB_ONBOARDING_FD_PAYMENT_DONE,
          }),
        );
      }

      if (selectedStatusSubStatusMapping.cleverTapEventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.cleverTapEventName,
          }),
        );
      }

      if (selectedStatusSubStatusMapping.appsFlyerEventName) {
        await AppsFlyerQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
          }),
        );
      }
      if (selectedStatusSubStatusMapping.googleAdsEventName && dcbCustomerDetail?.gclId) {
        await GoogleAdsConversionsEventLog.validateCreate({
          customerId: customer.id,
          gclId: dcbCustomerDetail.gclId,
          eventName: selectedStatusSubStatusMapping.googleAdsEventName,
          conversionValue: dcbCustomerDetail?.creditCardThreshold || 0,
          lenderId: LenderEnum.DCB_NOVIO,
        });
      }

      if (
        selectedStatusSubStatusMapping.firebaseEventName &&
        (dcbCustomerDetail?.status !== selectedStatusSubStatusMapping.status ||
          dcbCustomerDetail?.subStatus !== selectedStatusSubStatusMapping.subStatus)
      ) {
        await FirebaseAnalyticsQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.firebaseEventName as FirebaseAnalyticsEventEnum,
          }),
        );
      }

      if (selectedStatusSubStatusMapping.mixPanelEventName) {
        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.mixPanelEventName,
          }),
        );
      }

      // Mark hard rejection if the mapping has isPermanentRejected flag as true
      if (selectedStatusSubStatusMapping?.isPermanentRejected) {
        const permanentRejectionPayload = {
          isPermanentRejected: true,
          permanentRejectionDate: DateTime.local().toJSDate(),
        };

        if (dcbCustomerSummary) {
          await CustomerDcbSummary.validateUpdate(dcbCustomerSummary.id, permanentRejectionPayload);
        } else {
          await CustomerDcbSummary.validateCreate({
            customerId: customer.id,
            ...permanentRejectionPayload,
          });
        }

        await customer.load('customerSbmSummary');

        if (!customer.customerSbmSummary?.isPermanentRejected) {
          let customerMeta = customer.meta ?? {};

          if (customer.meta?.lenderDeeplink?.onboardingAssignment === OnboardingLenderDeeplinkAssignmentEnum.DCB) {
            customerMeta = {
              ...customer.meta,
              lenderDeeplink: {
                ...customer.meta.lenderDeeplink,
                onboardingAssignment: OnboardingLenderDeeplinkAssignmentEnum.SBM,
              },
            };
          }

          await Customer.validateUpdate(customer.id, {
            creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
            showDcb: false,
            showSbm: true,
            meta: customerMeta,
            ...(!customer.sbmVersion ? { sbmVersion: SbmVersionEnum.SMT } : {}),
          });
        }
      }

      return {
        status: selectedStatusSubStatusMapping.status as DcbCustomerStatusEnum,
        subStatus: selectedStatusSubStatusMapping.subStatus as DcbCustomerSubStatusEnum,
        eventName: eventName,
        eventCategory,
      };
    } catch (error) {
      throw error;
    }
  }

  private async processUnmappedOnboardingEvents(
    customer: Customer,
    webhookData: DcbSpenseDecryptedDataType,
  ): Promise<{ eventName: string }> {
    try {
      const eventName = _.snakeCase(webhookData.event?.name?.toUpperCase());
      const eventWebhookData: Record<string, unknown> = this.mapKeyWithValue(webhookData);
      const eventData = {
        customerId: customer.id,
        webhookName: eventName,
      };

      if (eventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK,
            eventName: `dcb_${eventName}`,
          }),
        );

        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as DcbSpenseWebookEventAttributeType,
            step: MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK,
            eventName: `dcb_${eventName}`,
          }),
        );
      }

      return {
        eventName,
      };
    } catch (error) {
      throw error;
    }
  }

  public async retry({ dcbWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ dcbWebhookLogId });
    } catch (error) {
      await this.storeError({ dcbWebhookLogId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  private mapKeyWithValue(
    source: Record<string, unknown>,
    target: Record<string, unknown> = {},
    parentKey?: string,
  ): Record<string, unknown> {
    if (!source) {
      return {};
    }

    const keysToIgnore = ['context', 'phone', 'email', 'address', 'gender', 'dob'];
    for (const [key, value] of Object.entries(source)) {
      if (keysToIgnore.includes(key)) {
        continue;
      }

      const composedKey = parentKey ? `${parentKey}_${key}` : `${key}`;
      if (!value) {
        target[composedKey] = '';
      } else if (typeof value !== 'object') {
        target[composedKey] = value;
      } else {
        this.mapKeyWithValue(value as Record<string, unknown>, target, composedKey);
      }
    }
    return target;
  }

  /**
   * Fetches event status/substatus mapping from EventStatusSubStatusMapping table
   * Filters by eventCode, eventType, eventStatus if they exist in webhook response
   */
  private async getEventStatusMapping(
    eventName: DcbSpenseEventNameEnum,
    webhookData: DcbSpenseDecryptedDataType,
  ): Promise<EventStatusSubStatusMapping[]> {
    const eventCode = (webhookData.event?.data as { code?: string })?.code;
    const eventType = webhookData.event?.data?.type;
    const eventStatus = (webhookData.event?.data as { status?: string })?.status;

    const baseQuery = EventStatusSubStatusMapping.query()
      .where(EventStatusSubStatusMapping.columnName('eventName'), eventName)
      .andWhere(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.DCB_NOVIO);

    if (eventName.startsWith('BANKING_CREDIT_CARD')) {
      return baseQuery;
    }

    if (eventCode) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('eventCode'), eventCode);
    }
    if (eventType) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('eventType'), eventType);
    }
    if (eventStatus) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('eventStatus'), eventStatus);
    }
    return baseQuery;
  }
}

export default new DcbSpenseWebhookQueue();
