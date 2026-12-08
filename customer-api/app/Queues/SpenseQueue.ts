import { DateTime } from 'luxon';
import {
  DefaultDecryptedDataEventType,
  SpenseDecryptedDataType,
  SpenseDecryptedDataType10,
  SpenseDecryptedDataType18,
  SpenseDecryptedDataType20,
  SpenseDecryptedDataType21,
  SpenseDecryptedDataType22,
  SpenseDecryptedDataType24,
  SpenseDecryptedDataType25,
  SpenseDecryptedDataType26,
  SpenseDecryptedDataType27,
  SpenseDecryptedDataType28,
  SpenseDecryptedDataType29,
  SpenseDecryptedDataType30,
  SpenseDecryptedDataType31,
  SpenseDecryptedDataType32,
  SpenseDecryptedDataType35,
  SpenseDecryptedDataType7,
  SpenseDecryptedDataType8,
  SpenseDecryptedDropoffEventDataType,
  SpenseWebookEventAttributeType,
} from 'Contracts/types/Spense';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';
import SpenseCipher from 'App/Libraries/Spense/cipher';
import Utils from 'App/Utils/Utils';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import Customer from 'App/Models/Customer';
import {
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  SpenseEventNamesEnum,
  SpenseWebhookEventDataCodeEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookTransactionEventEnum,
  SpenseWebhookEventStatusEnum,
  SbmSummaryEvents,
  SpenseEventCategoryEnum,
  SbmTransactionLedgerEvents,
  SbmQueueStatusEnum,
} from 'Contracts/enums/SbmSpense';
import CredilioApi from 'App/Libraries/CredilioApi';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import { LenderEnum } from 'Contracts/enums/Lender';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from './MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import _ from 'lodash';
import AppsFlyerQueue from './AppsFlyerQueue';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import EventActionMappingService from 'App/Services/EventActionMappingService';
import CustomerSbmSummaryQueue from './CustomerSbmSummaryQueue';
import SbmCustomerOnboardingSummaryService from 'App/Services/SbmCustomerOnboardingSummaryService';
import CreditCardLeadService from 'App/Services/CreditCardLeadService';
import ReferEarnService from 'App/Services/ReferEarnService';
import FirebaseAnalyticsQueue from './FirebaseAnalyticsQueue';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import { CreditCardJourneyTypeEnum } from 'Contracts/enums/Customer';
import GoogleAdsConversionsEventLog from 'App/Models/GoogleAdsConversionsEventLog';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import OliveUpiService from 'App/Services/OliveUpiService';

type PayloadType = { spenseWebhookLogId: number };

const spenseScCreateEvent = [
  SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE,
  SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE,
];

class SpenseQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ spenseWebhookLogId }: PayloadType, error: string): Promise<void> {
    MonitoringService.logMetric({ code: MonitoringCode.SPENSE_WEBHOOK, status: 'error', error: { message: error } });

    await SpenseWebhookLog.validateUpdate(spenseWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(spenseWebhookLog: SpenseWebhookLog): Promise<void> {
    try {
      await this.add({ spenseWebhookLogId: spenseWebhookLog.id });
    } catch (error) {
      await this.storeError(
        { spenseWebhookLogId: spenseWebhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ spenseWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ spenseWebhookLogId });
    } catch (error) {
      await this.storeError({ spenseWebhookLogId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ spenseWebhookLogId }: PayloadType): Promise<boolean> {
    try {
      const webhookData = await SpenseWebhookLog.find(spenseWebhookLogId);
      if (webhookData?.processed) {
        return true;
      }
      if (!webhookData?.response || Utils.isEmptyObject(webhookData.response) || !webhookData.response.encrypted) {
        throw 'Spense Encrypted Response not found';
      }

      const decryptedWebhookData =
        (webhookData.decryptedResponse as SpenseDecryptedDataType) ??
        SpenseCipher.decryptAES(webhookData.response?.encrypted as string);
      MonitoringService.logMetric({
        code: MonitoringCode.SPENSE_WEBHOOK,
        status: 'success',
        payload: decryptedWebhookData,
      });
      let customer;
      if (decryptedWebhookData?.context?.attributes?.customerId) {
        customer = await Customer.findOneBy({ code: decryptedWebhookData?.context?.attributes?.customerId });
      }
      await SpenseWebhookLog.updateOneBy(
        { id: spenseWebhookLogId },
        { customerId: customer?.id, decryptedResponse: decryptedWebhookData },
      );
      if (!customer) {
        throw 'Customer not found';
      }

      let remark: string | undefined;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let timeLineData: any = {};
      const eventName: SpenseEventNamesEnum = decryptedWebhookData.event?.name as SpenseEventNamesEnum;
      if (SpenseOnboardingEventMapping[decryptedWebhookData.event.name as SpenseEventNamesEnum]) {
        timeLineData = await this.processOnboardingEvents(customer, decryptedWebhookData, spenseWebhookLogId);
        remark = timeLineData?.isCustomerPermanentRejected
          ? 'Customer is hard rejected, cannot process further events'
          : remark;
      } else if (decryptedWebhookData.event.name === 'BANKING_ONBOARDING_BANDWIDTH_CHECK_SUCCESS') {
        timeLineData = {
          eventName: decryptedWebhookData.event?.name,
          eventCreatedAt: this.getEventCreatedAt(decryptedWebhookData.event?.created_at) ?? DateTime.now(),
        };
        remark = `CleverTap/MixPanel forwarding skipped for excluded event: ${decryptedWebhookData.event.name}`;
      } else {
        timeLineData = await this.processUnmappedOnboardingEvents(customer, decryptedWebhookData);
      }

      if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_COMPLETE) {
        await Customer.validateUpdate(customer.id, { isVisaRupayMigrationDone: true });
      }
      await EventActionMappingService.storeEventActionMappingForCustomer({
        response: decryptedWebhookData,
        customerId: customer.id,
        lenderId: LenderEnum.CREDILIO_GILD,
      });

      const customerSpenseTimeline = await CustomerSpenseTimeline.validateCreate({
        customerId: customer.id,
        response: decryptedWebhookData,
        ...timeLineData,
      });

      if (
        [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
        ].includes(eventName)
      ) {
        await CustomerSbmSummaryQueue.send({
          customerId: customerSpenseTimeline.customerId,
          event: customerSpenseTimeline.eventName as SpenseEventNamesEnum,
          eventDetails: customerSpenseTimeline.response,
          eventReceivedDate: customerSpenseTimeline.createdAt,
          customerSpenseTimelineId: customerSpenseTimeline.id,
          status: SbmQueueStatusEnum.QUEUED,
        });
      }

      let eventActionMapping;
      const isVKycSuccess = [
        SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
        SpenseEventNamesEnum.BANKING_ONBOARDING_FD_CREATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE,
        SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS,
      ].includes(eventName);
      if (!isVKycSuccess) {
        eventActionMapping = await EventActionMappingService.getEventActionMappingByWebhookData({
          response: decryptedWebhookData,
          lenderId: LenderEnum.CREDILIO_GILD,
        });
      }

      if (
        isVKycSuccess ||
        (eventActionMapping &&
          ['complete video kyc', 'video kyc failed'].includes(eventActionMapping?.header?.text?.toLowerCase())) ||
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR,
          SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS,
        ].includes(eventName)
      ) {
        await SbmCustomerOnboardingSummaryService.storeOrUpdateOnboardingSummary(customer.id, decryptedWebhookData);
      }

      await SpenseWebhookLog.updateOneBy(
        { id: spenseWebhookLogId },
        {
          customerId: customer.id,
          processedAt: DateTime.local().toUTC(),
          processed: true,
          error: false,
          remark,
        },
      );
      return true;
    } catch (error) {
      await this.storeError({ spenseWebhookLogId }, Utils.collectionToString(error.messages || error.message || error));
      return false;
    }
  }

  private deriveRejectionRemark(
    eventName: SpenseEventNamesEnum,
    event: SpenseDecryptedDataType['event'],
  ): string | undefined {
    const data = (event?.data ?? {}) as Record<string, string | undefined>;
    const isFailure = data.status === SpenseWebhookEventStatusEnum.FAILURE;
    const isErrorType = data.type === SpenseWebhookEventDataTypeEnum.ERROR;

    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON) {
      return data.reason || data.message;
    }
    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS && isErrorType) {
      return data.message;
    }
    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED && isFailure) {
      return data.error_description || data.description;
    }
    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_FAILURE) {
      return data.error_description;
    }
    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_FUNDING_ACCOUNT_INPUT && isErrorType) {
      return data.reason || data.message;
    }
    return undefined;
  }

  private async processOnboardingEvents(
    customer: Customer,
    webhookData: SpenseDecryptedDataType,
    spenseWebhookLogId: number,
  ): Promise<
    | {
        status: CredilioGildStatusEnum;
        subStatus?: CredilioGildSubStatusEnum | null;
        eventName: SpenseEventNamesEnum;
        eventCategory?: SpenseEventCategoryEnum;
        eventCreatedAt: DateTime;
        isCustomerPermanentRejected?: boolean;
      }
    | {
        eventName: SpenseEventNamesEnum;
        eventCategory?: SpenseEventCategoryEnum;
        eventCreatedAt: DateTime;
      }
  > {
    try {
      const eventName: SpenseEventNamesEnum = webhookData.event?.name as SpenseEventNamesEnum;
      const eventCategory = SbmSummaryEvents.includes(eventName)
        ? SpenseEventCategoryEnum.SUMMARY
        : SbmTransactionLedgerEvents.includes(eventName)
        ? SpenseEventCategoryEnum.TRANSACTION_LEDGER
        : undefined;

      await customer.refresh();
      await customer.load('customerSbmLeadDetails');
      await customer.load('customerSbmSummary');
      const sbmCustomerDetail = customer?.customerSbmLeadDetails;
      const customerSbmSummary = customer?.customerSbmSummary;

      const isWebJourney = sbmCustomerDetail?.journeyType === SpenseJourneyTypeEnum.WEB;

      const appsFlyerNonWebJourneyEvents = [
        AppsFlyerEventEnum.APF_ONBOARDING_PAYMENT_STATUS_SUCCESS,
        AppsFlyerEventEnum.APF_ACCOUNT_CREATION_SUCCESS,
      ];

      const isCardIssuedAlready =
        !!sbmCustomerDetail?.cardIssued || sbmCustomerDetail?.status === CredilioGildStatusEnum.CARD_ISSUED;

      const statusSubStatusMapping = await this.getEventStatusMapping(eventName, webhookData);

      let fdAmountWebhookData = {};
      if (!statusSubStatusMapping?.length) {
        throw new Error('Mapping for status not found');
      }

      let selectedStatusSubStatusMapping = statusSubStatusMapping[0];

      if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE,
        ].includes(eventName)
      ) {
        if (webhookData?.event?.data?.message) {
          selectedStatusSubStatusMapping =
            statusSubStatusMapping.find(
              (mapping) => mapping?.eventMessage?.toLowerCase() === webhookData?.event?.data?.message?.toLowerCase(),
            ) || selectedStatusSubStatusMapping;
        }
      }

      // Handle special events that need early return (no status update)
      if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK,
          SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ].includes(eventName)
      ) {
        const eventData = {
          customerId: customer.id,
          webhookName: eventName,
          isSbmVisa2Rupay: customer?.isVisaCustomer || false,
        };

        const eventWebhookData = this.mapKeyWithValue(webhookData);
        if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK) {
          Object.assign(eventWebhookData, {
            customerId: (webhookData?.event as SpenseDecryptedDataType8)?.data?.customer_id || null,
          });
        } else if (
          [
            SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
            SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
          ].includes(eventName)
        ) {
          const thresholdValue = (webhookData?.event as SpenseDecryptedDataType31)?.data?.threshold;
          const oldThreshold = customer?.customerSbmLeadDetails?.creditCardThreshold || 0;
          if (customer?.customerSbmLeadDetails?.id) {
            await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
              creditCardThreshold: thresholdValue as number,
              meta: Object.assign({}, customer.customerSbmLeadDetails.meta, {
                initialFdAmount: customer.customerSbmLeadDetails.meta?.initialFdAmount ?? String(thresholdValue),
              }),
            });
          }
          if (!oldThreshold && customer?.customerSbmLeadDetails?.cardIssued) {
            await ReferEarnService.onCardIssued({
              refereeId: customer.id,
              lender: LenderEnum.SBM,
              lenderLeadId: customer?.customerSbmLeadDetails?.id,
            });
            await AppsFlyerQueue.send(
              Object.assign({}, eventData, {
                webhookData: eventWebhookData as SpenseWebookEventAttributeType,
                step: AppsFlyerEventEnum.APF_SPENSE_WEBHOOK,
                eventCurrency: 'INR',
                afRevenue: thresholdValue as number,
                eventName: AppsFlyerEventEnum.APF_ONBOARDING_FD_PAYMENT_DONE,
              }),
            );

            await FirebaseAnalyticsQueue.send(
              Object.assign({}, eventData, {
                webhookData: eventWebhookData as SpenseWebookEventAttributeType,
                step: FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK,
                eventCurrency: 'INR',
                afRevenue: thresholdValue as number,
                eventName: FirebaseAnalyticsEventEnum.FB_ONBOARDING_FD_PAYMENT_DONE,
              }),
            );
          }
          if (!oldThreshold && thresholdValue) {
            await CredilioApi.updateSpenseFdAmount(
              customer.id,
              customer.customerSbmLeadDetails?.credilioLeadId,
              thresholdValue as number,
            );
          }

          Object.assign(eventWebhookData, {
            type: webhookData?.event?.data?.type || null,
            message: webhookData?.event?.data?.message || null,
            value: (webhookData?.event as SpenseDecryptedDataType31)?.data?.value || null,
            threshold: (webhookData?.event as SpenseDecryptedDataType31)?.data?.threshold || null,
          });
        }

        if (selectedStatusSubStatusMapping.cleverTapEventName) {
          await CleverTapQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as SpenseWebookEventAttributeType,
              step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.cleverTapEventName,
              lenderName: LenderEnum.SBM,
            }),
          );
        }

        if (
          selectedStatusSubStatusMapping.appsFlyerEventName &&
          !(
            isWebJourney &&
            appsFlyerNonWebJourneyEvents.includes(
              selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
            )
          )
        ) {
          await AppsFlyerQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as SpenseWebookEventAttributeType,
              step: AppsFlyerEventEnum.APF_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
            }),
          );
        }
        if (selectedStatusSubStatusMapping.firebaseEventName) {
          await FirebaseAnalyticsQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as SpenseWebookEventAttributeType,
              step: FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.firebaseEventName as FirebaseAnalyticsEventEnum,
            }),
          );
        }

        if (selectedStatusSubStatusMapping.mixPanelEventName) {
          await MixPanelQueue.send(
            Object.assign({}, eventData, {
              webhookData: eventWebhookData as SpenseWebookEventAttributeType,
              step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
              eventName: selectedStatusSubStatusMapping.mixPanelEventName,
              lenderName: LenderEnum.SBM,
            }),
          );
        }

        await SpenseWebhookLog.updateOneBy(
          { id: spenseWebhookLogId },
          {
            customerId: customer.id,
            processedAt: DateTime.local().toUTC(),
            processed: true,
            remark: 'Cannot update status for this event',
          },
        );

        const eventCreatedAt = this.getEventCreatedAt(webhookData.event?.created_at) ?? DateTime.now();

        const isCustomerPermanentRejected = customerSbmSummary?.isPermanentRejected;

        return { eventName, eventCategory, eventCreatedAt, isCustomerPermanentRejected };
      }

      // Handle VKYC_STATUS special events (CleverTap/Mixpanel for VKYC completion)
      if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const transactionEventsData = (webhookData?.event as SpenseDecryptedDataType26)?.data?.info?.transaction_events
          ?.data;
        const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
        const linkExpiryTimestamp = (webhookData.event as SpenseDecryptedDataType26)?.data.info?.weblink
          ?.linkExpiryTimestamp;
        const kycStatus = (webhookData.event as SpenseDecryptedDataType21)?.data?.status;

        const eventData = {
          customerId: customer.id,
          webhookName: eventName,
          aadhaarExpiryBasisKarza: linkExpiryTimestamp
            ? DateTime.fromSeconds(linkExpiryTimestamp).setZone('Asia/Kolkata').toISO()
            : null,
          isSbmVisa2Rupay: customer?.isVisaCustomer || false,
        };

        // Send VKYC completion events for specific statuses
        if (
          latestTransactionEvent?.event === SpenseWebhookTransactionEventEnum.CALL_COMPLETED ||
          kycStatus === SpenseWebhookEventStatusEnum.AGENT_SUCCESS ||
          kycStatus === SpenseWebhookEventStatusEnum.FAILURE
        ) {
          await CleverTapQueue.send(
            Object.assign({}, eventData, {
              webhookData: {} as SpenseWebookEventAttributeType,
              step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
              eventName: CleverTapEventEnum.VKYC_CUSTOMER_COMPLETED,
              lenderName: LenderEnum.SBM,
            }),
          );
          await MixPanelQueue.send(
            Object.assign({}, eventData, {
              webhookData: {} as SpenseWebookEventAttributeType,
              step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
              eventName: MixPanelEventsEnum.VKYC_CUSTOMER_COMPLETED,
              lenderName: LenderEnum.SBM,
            }),
          );
        }
      }

      // Handle CIF_CREATE error - check for 14-day rejection logic
      if (
        eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE &&
        webhookData.event?.data?.type === SpenseWebhookEventDataTypeEnum.ERROR
      ) {
        const firstCifCreateError = await CustomerSpenseTimeline.query()
          .where({ customerId: customer.id, eventName: SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE })
          .andWhereRaw(
            `${CustomerSpenseTimeline.columnName('response')}->'event'->'data'->>'type' ilike '${
              SpenseWebhookEventDataTypeEnum.ERROR
            }'`,
          )
          .orderBy(CustomerSpenseTimeline.columnName('createdAt'), 'asc')
          .first();

        if (firstCifCreateError && Math.abs(firstCifCreateError.createdAt.diff(DateTime.now(), 'days').days) >= 14) {
          // After 14 days, get rejected mapping
          const rejectedMapping = await EventStatusSubStatusMapping.query()
            .where(EventStatusSubStatusMapping.columnName('eventName'), eventName)
            .andWhere(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.CREDILIO_GILD)
            .andWhere(EventStatusSubStatusMapping.columnName('status'), CredilioGildStatusEnum.APPLICATION_REJECTED)
            .first();

          if (rejectedMapping) {
            selectedStatusSubStatusMapping = rejectedMapping;
          }
        }
      }

      // Handle AADHAAR event meta update
      if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR) {
        const sbmCustomerMeta = Object.assign({}, sbmCustomerDetail?.meta, {
          isAadharCompleted: true,
          aadharCompletedDate: DateTime.now(),
        });
        if (sbmCustomerDetail?.id) {
          await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
            meta: sbmCustomerMeta,
          });
        }
      }

      // Handle payment status changed - set fdAmount
      if (
        eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED &&
        (webhookData.event as SpenseDecryptedDataType18)?.data?.status === SpenseWebhookEventStatusEnum.SUCCESS
      ) {
        fdAmountWebhookData = Object.assign(fdAmountWebhookData, {
          fdAmount: sbmCustomerDetail?.creditCardThreshold,
        });
      }

      if (selectedStatusSubStatusMapping.status !== CredilioGildStatusEnum.CARD_TRACKING) {
        await SbmCustomerTimeline.validateCreate({
          status: selectedStatusSubStatusMapping.status as CredilioGildStatusEnum,
          subStatus: selectedStatusSubStatusMapping.subStatus as CredilioGildSubStatusEnum,
          customerId: customer.id,
        });
      }
      const incomingCreatedAt = this.getEventCreatedAt(webhookData.event?.created_at);

      const cardId = (webhookData.event as SpenseDecryptedDataType24)?.data?.card_id;
      const bankApplicationReferenceNo = spenseScCreateEvent.includes(eventName)
        ? // TODO: ask, what to use as bankApplicationReferenceNo.
          {
            bankApplicationReferenceNo: Utils.uniqueString(),
            cardId: cardId !== null ? cardId?.toString() : '',
          }
        : {};

      const entityId = spenseScCreateEvent.includes(eventName)
        ? (webhookData.event as SpenseDecryptedDataType24)?.data?.customer_id
        : eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_ORDER
        ? (webhookData.event as SpenseDecryptedDataType35)?.data?.credit_card_customer_id
        : null;

      if (entityId && sbmCustomerDetail?.id) {
        await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
          entityId,
        });
        fdAmountWebhookData = Object.assign(fdAmountWebhookData, {
          fdAmount: sbmCustomerDetail?.creditCardThreshold,
        });
      }

      if (!isCardIssuedAlready && selectedStatusSubStatusMapping.status !== CredilioGildStatusEnum.CARD_TRACKING) {
        const existingCreatedAt = sbmCustomerDetail?.spenseCreatedAt
          ? DateTime.fromJSDate(new Date(customer.customerSbmLeadDetails.spenseCreatedAt as unknown as string))
          : null;

        let canUpdateLeadStatus = true;
        if (incomingCreatedAt && existingCreatedAt) {
          canUpdateLeadStatus = incomingCreatedAt > existingCreatedAt;
        }

        if (
          customer?.customerSbmLeadDetails?.cardIssued ||
          sbmCustomerDetail?.status === CredilioGildStatusEnum.CARD_ISSUED ||
          customer.customerSbmSummary?.isPermanentRejected ||
          selectedStatusSubStatusMapping.status === CredilioGildStatusEnum.CARD_TRACKING
        ) {
          canUpdateLeadStatus = false;
        }

        if (canUpdateLeadStatus && sbmCustomerDetail?.id) {
          await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
            status: selectedStatusSubStatusMapping.status as CredilioGildStatusEnum,
            subStatus: selectedStatusSubStatusMapping.subStatus as CredilioGildSubStatusEnum,
            ...bankApplicationReferenceNo,
            spenseCreatedAt: incomingCreatedAt,
          });
        }

        if (
          (webhookData.event as SpenseDecryptedDataType10).data?.code ===
            SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS &&
          webhookData.event.data?.type === 'success'
        ) {
          const aadhaarValidationTime = webhookData?.event?.created_at
            ? DateTime.fromISO(webhookData.event.created_at).isValid
              ? DateTime.fromISO(webhookData.event.created_at).setZone('Asia/Kolkata')
              : DateTime.fromJSDate(new Date(webhookData.event.created_at)).setZone('Asia/Kolkata')
            : null;
          if (aadhaarValidationTime) {
            const aadhaarExpiry = aadhaarValidationTime.plus({ hours: 72 }).toISO();
            if (customer.customerSbmLeadDetails) {
              const meta = Object.assign({}, customer.customerSbmLeadDetails.meta, {
                aadhaarExpiryDate: aadhaarExpiry,
              });
              await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
                meta,
              });
            }
          }
        }

        // Re-assert APPLICATION_REJECTED (with its matching subStatus mapping) so the refund-status
        // webhook still reaches the partner, even though the block above blocked this update.

        let rejectionStatus = null;
        if (
          canUpdateLeadStatus === false &&
          eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS &&
          sbmCustomerDetail?.status === CredilioGildStatusEnum.APPLICATION_REJECTED
        ) {
          rejectionStatus = CredilioGildStatusEnum.APPLICATION_REJECTED;
          canUpdateLeadStatus = true;
        }

        if (
          !customer?.customerSbmLeadDetails?.cardIssued &&
          selectedStatusSubStatusMapping.status !== CredilioGildStatusEnum.CARD_TRACKING
        ) {
          const sbmCustomer = await SbmCustomerDetail.findOneBy({ customerId: customer.id });
          if (sbmCustomerDetail?.credilioLeadId) {
            const updateStatusResponse = await CredilioApi.updateSbmApplicationStatus(
              customer.id,
              customer.customerSbmLeadDetails.credilioLeadId,
              {
                current: rejectionStatus || selectedStatusSubStatusMapping.status,
                subStatus: selectedStatusSubStatusMapping.subStatus
                  ? selectedStatusSubStatusMapping.displaySubStatus
                  : null,
                ...bankApplicationReferenceNo,
                spenseCreatedAt: incomingCreatedAt?.toISO(),
                canUpdateLeadStatus,
                utmReferrer: customer.referrer,
                utmSource: customer.utmSource,
                utmCampaign: customer.utmCampaign,
                fdAmount: sbmCustomerDetail?.creditCardThreshold,
                aadhaarExpiryDate: sbmCustomer?.meta?.aadhaarExpiryDate,
                ...(sbmCustomerDetail?.meta?.fdApplicationFlow
                  ? { fdApplicationFlow: sbmCustomerDetail?.meta.fdApplicationFlow }
                  : {}),
                isSbmVisaMigrationUser: customer?.isVisaCustomer || false,
                remark: this.deriveRejectionRemark(eventName, webhookData.event),
              },
            );

            if (updateStatusResponse?.success && updateStatusResponse?.data) {
              await CreditCardLeadService.updateLeadTrackingMeta('sbm', customer.id, updateStatusResponse.data);
            }
          }
        }
      }

      if (spenseScCreateEvent.includes(eventName) && customer.customerSbmLeadDetails?.creditCardThreshold) {
        await ReferEarnService.onCardIssued({
          refereeId: customer.id,
          lender: LenderEnum.SBM,
          lenderLeadId: customer?.customerSbmLeadDetails?.id,
        });
      }

      if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS) {
        await OliveUpiService.enableCustomerUpi(customer);
      }

      if (
        spenseScCreateEvent.includes(eventName) &&
        selectedStatusSubStatusMapping.status === CredilioGildStatusEnum.CARD_ISSUED &&
        !sbmCustomerDetail?.cardIssued
      ) {
        await SbmCustomerDetail.updateOneBy(
          { customerId: customer.id },
          {
            cardIssued: true,
            status: selectedStatusSubStatusMapping.status,
            subStatus: selectedStatusSubStatusMapping.subStatus as CredilioGildSubStatusEnum,
            cardIssuedDate: DateTime.local().toISO() as string,
          },
        );

        await Customer.updateOneBy(
          { id: customer.id },
          { creditCardJourneyType: CreditCardJourneyTypeEnum.SBM, showSbm: true },
        );
      }

      const eventData = {
        customerId: customer.id,
        webhookName: eventName,
        journeyType: webhookData.context?.attributes?.journeyType,
        ...fdAmountWebhookData,
        isSbmVisa2Rupay: customer?.isVisaCustomer || false,
      };

      // eslint-disable-next-line prefer-const
      let eventWebhookData = {};
      if (
        [SpenseEventNamesEnum.BANKING_ONBOARDING_ACCOUNT, SpenseEventNamesEnum.BANKING_ONBOARDING_APPLICATION].includes(
          eventName,
        )
      ) {
        const isAccountEvent = eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_ACCOUNT;
        const fdApplicationFlow = isAccountEvent ? 'FD, Form, VKYC' : 'Default';

        if (
          sbmCustomerDetail?.id &&
          !sbmCustomerDetail?.meta?.fdApplicationFlow &&
          sbmCustomerDetail?.meta?.isAadharCompleted
        ) {
          await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
            meta: { ...customer.customerSbmLeadDetails.meta, fdApplicationFlow: fdApplicationFlow },
          });

          Object.assign(eventWebhookData, {
            fd_application_flow: fdApplicationFlow,
          });
        }
        Object.assign(eventWebhookData, {
          ...(isAccountEvent && {
            fd_amount_selected: (webhookData.event as DefaultDecryptedDataEventType)?.data?.type,
          }),
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL_BLACKLIST,
          SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL_INPUT,
          SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL,
        ].includes(eventName as SpenseEventNamesEnum)
      ) {
        Object.assign(eventWebhookData, {
          email: webhookData.context.email,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_NOMINEE) {
        Object.assign(eventWebhookData, {
          nominee_status:
            String(webhookData.event?.data?.message).toLowerCase() === 'nominee was updated'
              ? 'updated'
              : 'not updated',
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_WEBLINK) {
        Object.assign(eventWebhookData, {
          vkyc_link: (webhookData?.event as SpenseDecryptedDataType20)?.data?.url || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const transactionEventsData = (webhookData?.event as SpenseDecryptedDataType26)?.data?.info?.transaction_events
          ?.data;
        const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
        const linkExpiryTimestamp = (webhookData.event as SpenseDecryptedDataType26)?.data.info?.weblink
          ?.linkExpiryTimestamp;

        Object.assign(eventWebhookData, {
          vkyc_status: webhookData?.event?.data?.type || null,
          sub_status: selectedStatusSubStatusMapping.displaySubStatus ?? '',
          agent_status: latestTransactionEvent?.data?.agentStatus || null,
          agent_remarks: latestTransactionEvent?.data?.agentRemarks || null,
          aadhaarExpiryBasisKarza: linkExpiryTimestamp
            ? DateTime.fromSeconds(linkExpiryTimestamp).setZone('Asia/Kolkata')
            : null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY) {
        Object.assign(eventData, {
          journeyType: webhookData.context?.attributes?.journeyType,
        });

        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType10)?.data?.code || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          spenseCreatedAt: webhookData?.event?.created_at || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE) {
        const addresses = (webhookData?.event as SpenseDecryptedDataType22)?.data?.address;

        Object.assign(eventWebhookData, {
          cif_status: webhookData?.event?.data?.type || null,
          dob: (webhookData?.event as SpenseDecryptedDataType22)?.data?.dob || null,
          current_city: addresses?.find((address) => address.category === 'COMMUNICATION')?.city,
          permanent_city: addresses?.find((address) => address.category === 'PERMANENT')?.city,
          gender: (webhookData?.event as SpenseDecryptedDataType22)?.data?.gender || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_MAX_ATTEMPT,
          SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ORDER,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_ORDER,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_SUCCESS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_FAILURE,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_BILLING_CYCLE_INITIATED,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_BLOCK,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_INVALID_ACTIVATION_CODE,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REQUEST,
        ].includes(eventName as SpenseEventNamesEnum)
      ) {
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });

        if (
          eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS &&
          webhookData?.event?.data?.message?.toLowerCase() === 'refund successful'
        ) {
          Object.assign(eventWebhookData, {
            status: (webhookData.event as SpenseDecryptedDataType10)?.data?.status || null,
          });
        }
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED) {
        Object.assign(eventWebhookData, {
          status: (webhookData?.event as SpenseDecryptedDropoffEventDataType)?.data?.status || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDropoffEventDataType)?.data?.code || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType10)?.data?.code || null,
          type: (webhookData.event as SpenseDecryptedDataType10)?.data?.type || null,
          status: (webhookData.event as SpenseDecryptedDataType10)?.data?.status || null,
          message: (webhookData.event as SpenseDecryptedDataType10)?.data?.message || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRED,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR,
        ].includes(eventName)
      ) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType10)?.data?.code || null,
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          spenseCreatedAt: webhookData?.event?.created_at || null,
        });
        if (SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR === eventName) {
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
      } else if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_SET_LIMIT) {
        const cardControl = (webhookData?.event as SpenseDecryptedDataType27)?.data?.limit_changes?.control;
        Object.assign(eventWebhookData, {
          domestic_atm_enabled: cardControl?.domestic?.atm?.enabled ? 'YES' : 'NO',
          domestic_pos_enabled: cardControl?.domestic?.pos?.enabled ? 'YES' : 'NO',
          domestic_contactless_enabled: cardControl?.domestic?.contactless?.enabled ? 'YES' : 'NO',
          domestic_online_enabled: cardControl?.domestic?.online?.enabled ? 'YES' : 'NO',
          international_atm_enabled: cardControl?.international?.atm?.enabled ? 'YES' : 'NO',
          international_pos_enabled: cardControl?.international?.pos?.enabled ? 'YES' : 'NO',
          international_contactless_enabled: cardControl?.international?.contactless?.enabled ? 'YES' : 'NO',
          international_online_enabled: cardControl?.international?.online?.enabled ? 'YES' : 'NO',
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_ONBOARDING_NAME_MATCH,
          SpenseEventNamesEnum.BANKING_ONBOARDING_STATE_CHECK,
          SpenseEventNamesEnum.BANKING_ONBOARDING_DISTRICT_CHECK,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PINCODE_CHECK,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AGE_CHECK,
          SpenseEventNamesEnum.BANKING_ONBOARDING_AML_CHECK,
        ].includes(eventName)
      ) {
        Object.assign(eventWebhookData, {
          status: (webhookData.event as SpenseDecryptedDropoffEventDataType)?.data?.status || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS,
          SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
        ].includes(eventName)
      ) {
        Object.assign(eventWebhookData, {
          status: (webhookData.event as SpenseDecryptedDataType18)?.data?.status || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION) {
        const usageStr = (webhookData?.event as SpenseDecryptedDataType25)?.data?.usage;
        const usage = usageStr ? parseFloat(usageStr.replace('%', '')) : null;
        if (sbmCustomerDetail?.id) {
          await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
            creditCardUtilization: usage as number,
          });
        }
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          usage: (webhookData?.event as SpenseDecryptedDataType25)?.data?.usage || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED) {
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
          payment_method: (webhookData?.event as SpenseDecryptedDataType28)?.data?.payment_method || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_NOT_ACTIVATED) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType29)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          days: (webhookData?.event as SpenseDecryptedDataType29)?.data?.days || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE,
        ].includes(webhookData.event.name as SpenseEventNamesEnum)
      ) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType10)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          type: webhookData?.event?.data?.type || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_PAYMENT_STATUS) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType30)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          transaction_status: (webhookData.event as SpenseDecryptedDataType30)?.data?.transaction_status || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAN_INPUT) {
        Object.assign(eventWebhookData, {
          code: (webhookData.event as SpenseDecryptedDataType32)?.data?.code || null,
          message: webhookData?.event?.data?.message || null,
          attempt: (webhookData.event as SpenseDecryptedDataType32)?.data?.attempt || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP) {
        Object.assign(eventWebhookData, {
          attempt: (webhookData?.event as SpenseDecryptedDataType32)?.data?.attempt || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_OTP,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_APPROVED,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
        ].includes(eventName)
      ) {
        if (eventName === SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST && sbmCustomerDetail?.id) {
          await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
            creditCardClosureInitiated: true,
            creditCardClosureWithdraw: false,
            creditCardClosureInitiatedAt: incomingCreatedAt ?? DateTime.now(),
            creditCardClosureWithdrawAt: null,
          });
        }
        Object.assign(eventWebhookData, {
          type: webhookData?.event?.data?.type || null,
          message: webhookData?.event?.data?.message || null,
        });
      } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAN) {
        const meta = Object.assign({}, customer.customerSbmLeadDetails.meta, {
          flowType: (webhookData?.event as SpenseDecryptedDataType7)?.data?.flow_type,
        });
        await SbmCustomerDetail.validateUpdate(customer.customerSbmLeadDetails.id, {
          meta,
        });
      }

      if (eventName !== SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
        const webhookDataAttributes = this.mapKeyWithValue(webhookData);
        Object.assign(eventWebhookData, webhookDataAttributes);
      }

      if (selectedStatusSubStatusMapping.cleverTapEventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as SpenseWebookEventAttributeType,
            step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.cleverTapEventName,
            lenderName: LenderEnum.SBM,
          }),
        );
      }

      if (spenseScCreateEvent.includes(eventName) && customer.customerSbmLeadDetails?.creditCardThreshold) {
        if (
          selectedStatusSubStatusMapping.appsFlyerEventName &&
          !(
            isWebJourney &&
            appsFlyerNonWebJourneyEvents.includes(
              selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
            )
          )
        ) {
          await AppsFlyerQueue.send(
            Object.assign({}, eventData, {
              eventCurrency: 'INR',
              afRevenue: customer.customerSbmLeadDetails?.creditCardThreshold || 0,
              webhookData: eventWebhookData as SpenseWebookEventAttributeType,
              step: AppsFlyerEventEnum.APF_SPENSE_WEBHOOK,
              eventName: AppsFlyerEventEnum.APF_ONBOARDING_FD_PAYMENT_DONE,
            }),
          );
        }

        await FirebaseAnalyticsQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as SpenseWebookEventAttributeType,
            step: FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK,
            eventCurrency: 'INR',
            afRevenue: customer.customerSbmLeadDetails?.creditCardThreshold || 0,
            eventName: FirebaseAnalyticsEventEnum.FB_ONBOARDING_FD_PAYMENT_DONE,
          }),
        );
      }

      if (
        selectedStatusSubStatusMapping.appsFlyerEventName &&
        !(
          isWebJourney &&
          appsFlyerNonWebJourneyEvents.includes(selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum)
        )
      ) {
        await AppsFlyerQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData,
            step: AppsFlyerEventEnum.APF_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.appsFlyerEventName as AppsFlyerEventEnum,
          }),
        );
      }

      if (selectedStatusSubStatusMapping.googleAdsEventName && sbmCustomerDetail?.gclId) {
        await GoogleAdsConversionsEventLog.validateCreate({
          customerId: customer.id,
          gclId: sbmCustomerDetail.gclId,
          eventName: selectedStatusSubStatusMapping.googleAdsEventName,
          conversionValue: sbmCustomerDetail?.creditCardThreshold || 0,
          lenderId: LenderEnum.CREDILIO_GILD,
        });
      }

      if (
        (selectedStatusSubStatusMapping.firebaseEventName &&
          sbmCustomerDetail?.status !== selectedStatusSubStatusMapping.status) ||
        sbmCustomerDetail?.subStatus !== selectedStatusSubStatusMapping.subStatus
      ) {
        await FirebaseAnalyticsQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData,
            step: FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.firebaseEventName as FirebaseAnalyticsEventEnum,
          }),
        );
      }

      if (selectedStatusSubStatusMapping.mixPanelEventName) {
        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as SpenseWebookEventAttributeType,
            step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
            eventName: selectedStatusSubStatusMapping.mixPanelEventName,
            lenderName: LenderEnum.SBM,
          }),
        );
      }

      // Mark hard rejection if the mapping has isPermanentRejected flag as true
      if (selectedStatusSubStatusMapping?.isPermanentRejected) {
        const permanentRejectionPayload = {
          isPermanentRejected: true,
          permanentRejectionDate: DateTime.local().toJSDate(),
        };

        if (customerSbmSummary) {
          await CustomerSbmSummary.validateUpdate(customerSbmSummary.id, permanentRejectionPayload);
        } else {
          await CustomerSbmSummary.validateCreate({
            customerId: customer.id,
            ...permanentRejectionPayload,
          });
        }

        await customer.load('customerDcbSummary');

        if (!customer.customerDcbSummary?.isPermanentRejected) {
          let customerMeta = customer.meta ?? {};

          if (customer.meta?.lenderDeeplink?.onboardingAssignment === OnboardingLenderDeeplinkAssignmentEnum.SBM) {
            customerMeta = {
              ...customer.meta,
              lenderDeeplink: {
                ...customer.meta.lenderDeeplink,
                onboardingAssignment: OnboardingLenderDeeplinkAssignmentEnum.DCB,
              },
            };
          }

          await Customer.validateUpdate(customer.id, {
            creditCardJourneyType: CreditCardJourneyTypeEnum.DCB,
            showDcb: true,
            showSbm: false,
            meta: customerMeta,
          });
        }
      }

      const eventCreatedAt = incomingCreatedAt ?? DateTime.now();

      return {
        status: selectedStatusSubStatusMapping.status as CredilioGildStatusEnum,
        subStatus: selectedStatusSubStatusMapping.subStatus as CredilioGildSubStatusEnum,
        eventName: eventName,
        eventCategory,
        eventCreatedAt,
      };
    } catch (error) {
      throw error;
    }
  }

  private async processUnmappedOnboardingEvents(
    customer: Customer,
    webhookData: SpenseDecryptedDataType,
  ): Promise<{ eventName: string; eventCreatedAt: DateTime }> {
    try {
      const eventData = {
        customerId: customer.id,
        webhookName: webhookData.event?.name,
        isSbmVisa2Rupay: customer?.isVisaCustomer || false,
      };

      const eventName = _.snakeCase(webhookData.event?.name);
      const eventWebhookData: Record<string, unknown> = this.mapKeyWithValue(webhookData);

      if (eventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as SpenseWebookEventAttributeType,
            step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
            eventName,
            lenderName: LenderEnum.SBM,
          }),
        );

        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: eventWebhookData as SpenseWebookEventAttributeType,
            step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
            eventName,
            lenderName: LenderEnum.SBM,
          }),
        );
      }

      const eventCreatedAt = this.getEventCreatedAt(webhookData.event?.created_at) ?? DateTime.now();

      return {
        eventName: webhookData.event?.name,
        eventCreatedAt,
      };
    } catch (error) {
      throw error;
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getEventCreatedAt(createdAt: any): DateTime | null {
    if (createdAt && DateTime.fromISO(createdAt).isValid) {
      return DateTime.fromISO(createdAt).setZone('utc').plus(Utils.IST_OFFSET);
    }

    if (createdAt && DateTime.fromJSDate(new Date(createdAt)).isValid) {
      return DateTime.fromJSDate(new Date(createdAt)).setZone('utc').plus(Utils.IST_OFFSET);
    }

    return null;
  }

  /**
   * Fetches event status/substatus mapping from EventStatusSubStatusMapping table
   * Filters by eventCode, eventType, eventStatus if they exist in webhook response
   */
  private async getEventStatusMapping(
    eventName: SpenseEventNamesEnum,
    webhookData: SpenseDecryptedDataType,
  ): Promise<EventStatusSubStatusMapping[]> {
    const eventCode = (webhookData.event?.data as { code?: string })?.code;
    const eventType = webhookData.event?.data?.type;
    const eventStatus = (webhookData.event?.data as { status?: string })?.status;
    const dropoffReason = (webhookData.event?.data as { dropoff_reason?: string })?.dropoff_reason;

    const baseQuery = EventStatusSubStatusMapping.query()
      .where(EventStatusSubStatusMapping.columnName('eventName'), eventName)
      .andWhere(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.CREDILIO_GILD);

    if (eventName.startsWith('BANKING_CREDIT_CARD') || eventName.startsWith('BANKING_MIGRATION')) {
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
    if (dropoffReason) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('dropoffReason'), dropoffReason);
    } else {
      baseQuery.andWhereNull(EventStatusSubStatusMapping.columnName('dropoffReason'));
    }
    return baseQuery;
  }
}

export default new SpenseQueue();
