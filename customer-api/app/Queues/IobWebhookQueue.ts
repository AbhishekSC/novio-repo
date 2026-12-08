import { DateTime } from 'luxon';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import Utils from 'App/Utils/Utils';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import IobWebhookLog from 'App/Models/IobWebhookLog';
import Customer from 'App/Models/Customer';
import CustomerIobWebhookTimeline from 'App/Models/CustomerIobWebhookTimeline';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import {
  IobStatusEnum,
  IobSubStatusEnum,
  IobWebhookEventCategoryEnum,
  IobWebhookEventNamesEnum,
} from 'Contracts/enums/Iob';
import { IobDecryptedWebhookDataType, IobWebhookEventAttributeType } from 'Contracts/types/Iob';
import { LenderEnum } from 'Contracts/enums/Lender';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from './MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import AppsFlyerQueue from './AppsFlyerQueue';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import _ from 'lodash';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import IobCardManagementEncryptionService from 'App/Libraries/Lenders/IOB/CardManagement/Encryption/index';
import { IobWebhookEventMapping } from 'Contracts/constants/Iob';
// import EarnedRewardsService from 'App/Services/EarnedRewardsService';
import { RewardsSourceEnum, RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from 'Contracts/enums/Rewards';
import RewardServiceEarnCreditProducer from 'App/Kafka/Producers/RewardServiceEarnCreditProducer';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';

type PayloadType = { iobWebhookLogId: number };

class IobWebhookQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ iobWebhookLogId }: PayloadType, error: string): Promise<void> {
    MonitoringService.logMetric({ code: MonitoringCode.IOB_WEBHOOK, status: 'error', error: { message: error } });

    await IobWebhookLog.validateUpdate(iobWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(iobWebhookLog: IobWebhookLog): Promise<void> {
    try {
      await this.add({ iobWebhookLogId: iobWebhookLog.id });
    } catch (error) {
      await this.storeError(
        { iobWebhookLogId: iobWebhookLog.id },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Utils.collectionToString((error as any).messages || (error as any).message || error),
      );
    }
  }

  public async retry({ iobWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ iobWebhookLogId });
    } catch (error) {
      await this.storeError(
        { iobWebhookLogId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Utils.collectionToString((error as any).messages || (error as any).message || error),
      );
    }
  }

  public async process({ iobWebhookLogId }: PayloadType): Promise<boolean> {
    try {
      const webhookData = await IobWebhookLog.find(iobWebhookLogId);
      if (webhookData?.processed) {
        return true;
      }
      if (!webhookData?.response || Utils.isEmptyObject(webhookData.response)) {
        throw 'IOB Webhook Response not found';
      }

      const encryptedPayload = webhookData.response as unknown as { data: string; key: string };
      if (!encryptedPayload.data || !encryptedPayload.key) {
        throw 'IOB Webhook encrypted data or key not found';
      }

      const encryptionService = new IobCardManagementEncryptionService();
      const iobWebhookData = (await encryptionService.decryptWebhookPayload(
        encryptedPayload,
      )) as unknown as IobDecryptedWebhookDataType;

      await IobWebhookLog.updateOneBy(
        { id: iobWebhookLogId },
        { decryptedResponse: iobWebhookData as unknown as Record<string, unknown> },
      );

      MonitoringService.logMetric({
        code: MonitoringCode.IOB_WEBHOOK,
        status: 'success',
        payload: iobWebhookData,
      });

      let customer: Customer | null = null;
      const isgAccountNumber = iobWebhookData?.event?.data?.customerId;
      if (!isgAccountNumber) {
        throw 'Customer ISG Account Number not found in webhook data';
      }

      let iobCustomerDetail = await IobCustomerDetail.findOneBy({ cardCreationAccountNo: isgAccountNumber });

      if (!iobCustomerDetail) {
        iobCustomerDetail = await IobCustomerDetail.query()
          .whereRaw(`${IobCustomerDetail.columnName('meta')}->>'isgCardCreationAccountNo' = ?`, [isgAccountNumber])
          .first();
      }

      if (!iobCustomerDetail) {
        throw 'IOB Customer Detail not found';
      }

      customer = await Customer.findOneBy({ id: iobCustomerDetail.customerId });

      if (!customer) {
        throw 'Customer not found';
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let timeLineData: any = {};
      const eventName: IobWebhookEventNamesEnum = iobWebhookData.event?.name as IobWebhookEventNamesEnum;
      if (IobWebhookEventMapping[eventName]) {
        timeLineData = await this.processMappedEvents(customer, iobWebhookData, iobWebhookLogId);
      } else {
        timeLineData = await this.processUnmappedEvents(customer, iobWebhookData);
      }

      await CustomerIobWebhookTimeline.validateCreate({
        customerId: customer.id,
        response: iobWebhookData,
        ...timeLineData,
      });

      await IobWebhookLog.updateOneBy(
        { id: iobWebhookLogId },
        { customerId: customer.id, processedAt: DateTime.local().toUTC(), processed: true, error: false },
      );
      return true;
    } catch (error) {
      await this.storeError(
        { iobWebhookLogId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Utils.collectionToString((error as any).messages || (error as any).message || error),
      );
      return false;
    }
  }

  public async processMappedEvents(
    customer: Customer,
    webhookData: IobDecryptedWebhookDataType,
    iobWebhookLogId: number,
  ): Promise<{
    status?: IobStatusEnum;
    subStatus?: IobSubStatusEnum | null;
    eventName: IobWebhookEventNamesEnum;
    eventCategory?: IobWebhookEventCategoryEnum;
    eventCreatedAt: DateTime;
  }> {
    try {
      const eventName = webhookData.event?.name as IobWebhookEventNamesEnum;
      const eventCategory = this.getEventCategory(eventName);

      const statusSubStatusMapping = await this.getEventStatusMapping(eventName, webhookData);

      if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED) {
        const cardClosedDate = DateTime.now();

        await IobCustomerDetail.updateOneBy({ customerId: customer.id }, { cardClosed: true, cardClosedDate });

        await IobCustomerDetailsNovio.updateOneBy({ customerId: customer.id }, { cardClosed: true, cardClosedDate });
      }

      if (!statusSubStatusMapping?.length) {
        await IobWebhookLog.updateOneBy(
          { id: iobWebhookLogId },
          {
            customerId: customer.id,
            processedAt: DateTime.local().toUTC(),
            processed: true,
            remark: 'No status mapping found for this event',
          },
        );

        const eventCreatedAt = this.getEventCreatedAt(webhookData.event?.created_at) ?? DateTime.now();
        return { eventName, eventCategory, eventCreatedAt };
      }

      let selectedMapping = statusSubStatusMapping[0];

      if (webhookData?.event?.data?.type) {
        const typeBasedMapping = statusSubStatusMapping.find(
          (mapping) => mapping?.eventType?.toLowerCase() === webhookData.event.data.type?.toLowerCase(),
        );
        if (typeBasedMapping) {
          selectedMapping = typeBasedMapping;
        }
      }

      const incomingCreatedAt = this.getEventCreatedAt(webhookData.event?.created_at);

      const eventData = {
        customerId: customer.id,
        webhookName: eventName,
        journeyType: webhookData.context?.attributes?.journeyType as SpenseJourneyTypeEnum | undefined,
      };

      const iobEventWebhookData: Record<string, unknown> = await this.extractEventSpecificData(
        eventName,
        webhookData,
        customer,
        iobWebhookLogId,
      );

      const flattenedData = this.mapKeyWithValue(webhookData);
      Object.assign(iobEventWebhookData, flattenedData);

      if (selectedMapping.cleverTapEventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: iobEventWebhookData as IobWebhookEventAttributeType,
            step: CleverTapEventEnum.IOB_WEBHOOK,
            eventName: selectedMapping.cleverTapEventName,
          }),
        );
      }

      if (selectedMapping.appsFlyerEventName) {
        await AppsFlyerQueue.send(
          Object.assign({}, eventData, {
            webhookData: iobEventWebhookData as IobWebhookEventAttributeType,
            step: AppsFlyerEventEnum.APF_IOB_WEBHOOK,
            eventName: selectedMapping.appsFlyerEventName as AppsFlyerEventEnum,
          }),
        );
      }

      if (selectedMapping.mixPanelEventName) {
        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: iobEventWebhookData as IobWebhookEventAttributeType,
            step: MixPanelEventsEnum.IOB_WEBHOOK,
            eventName: selectedMapping.mixPanelEventName,
          }),
        );
      }

      const eventCreatedAt = incomingCreatedAt ?? DateTime.now();

      return {
        status: selectedMapping.status as IobStatusEnum,
        subStatus: selectedMapping.subStatus as IobSubStatusEnum,
        eventName,
        eventCategory,
        eventCreatedAt,
      };
    } catch (error) {
      throw error;
    }
  }

  private async extractEventSpecificData(
    eventName: IobWebhookEventNamesEnum,
    webhookData: IobDecryptedWebhookDataType,
    customer: Customer,
    iobWebhookLogId: number,
  ): Promise<Record<string, unknown>> {
    const data = webhookData.event?.data || {};
    const eventWebhookData: Record<string, unknown> = {};
    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS
    ) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.status = data.status || null;

      if (
        (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS ||
          eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS) &&
        iobCustomerDetail
      ) {
        await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
          virtualCardActivated: true,
          cardActivationDate: DateTime.now().toJSDate(),
        });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            virtualCardActivated: true,
            cardActivationDate: DateTime.now(),
          });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_CARD_ACTIVATION,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerDetail.customerId },
          });
        }
      }
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_BLOCK ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UNLOCK
    ) {
      eventWebhookData.type = data.type || null;
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE
    ) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION) {
      eventWebhookData.code = data.code || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.type = data.type || null;
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_SUCCESS ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED
    ) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.status = data.status || null;
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_GENERATE_STATEMENT ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION
    ) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.BillDetails = data.BillDetails || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_LAST_SIX_DIGITS_AVAILABLE) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH) {
      eventWebhookData.code = data.code || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.type = data.type || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NPA_BLOCK_CODE_NOTIFICATION) {
      eventWebhookData.code = data.code || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.type = data.type || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_BILL_PAYMENT_PERCENTAGE) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.repaymentPercentage = data?.billDetails?.repaymentPercentage || null;
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_CMS_UPDATE ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS
    ) {
      eventWebhookData.status = data?.billDetails?.status || null;
      eventWebhookData.type = data.type || null;
      eventWebhookData.amount = data?.amountPaid || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.payment_method = data.payment_method || null;
    } else if (
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAY_BILL_USING_FD_INITIATE ||
      eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAY_BILL_USING_FD_SUCCESS
    ) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
      eventWebhookData.status = data.status || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION) {
      eventWebhookData.type = data.type || null;
      eventWebhookData.usage = data?.billDetails?.usagePercent || null;
      if (iobCustomerDetail && data?.billDetails?.usagePercent) {
        await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
          creditCardUtilization: data?.billDetails?.usagePercent as number,
        });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            creditCardUtilization: data?.billDetails?.usagePercent as number,
          });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_CREDIT_UTILIZATION,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerDetail.customerId },
          });
        }
      }
    } else if (eventName === IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_REWARDS) {
      // await EarnedRewardsService.revertRewardsEarnedTransactions({
      //   customerId: customer.id,
      //   earnedDate: webhookData.event?.created_at
      //     ? DateTime.fromISO(webhookData.event.created_at).toJSDate()
      //     : DateTime.now().toJSDate(),
      //   source: RewardsSourceEnum.IOB,
      //   transactionId: webhookData.event?.data?.transactionId || null,
      // });
      // Coin-ledger crediting has migrated to novio-reward-service. Dedup +
      // ack now mirrors EarnedRewardsQueue's (SBM) pattern — a local
      // EarnedRewardsQueueLog row tracks the forward, keyed by
      // iobWebhookLogId (via sourceRewardsQueueLogId) so this exact IOB
      // webhook can never be double-credited, even across retries/redelivery.
      // A successful publish here only means reward-service received it, not
      // that it credited it — the row stays awaitingRewardServiceAck until
      // EarnAckConsumerHandler hears the real outcome back.
      const earnedDate = (this.getEventCreatedAt(webhookData.event?.created_at) ?? DateTime.now())
        .toJSDate()
        .toISOString();
      const earnedRewardsQueueLog = await EarnedRewardsQueueLog.validateCreate({
        customerId: customer.id,
        source: RewardsSourceEnum.IOB,
        sourceRewardsQueueLogId: iobWebhookLogId,
        payload: { rewardPoints: data?.rewardPoints || 0 },
        rewardsEarnedDate: new Date(earnedDate),
        retryCount: 0,
      });
      try {
        await RewardServiceEarnCreditProducer.send({
          customerId: customer.id,
          source: RewardsSourceEnum.IOB,
          coins: data?.rewardPoints || 0,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
          earnedDate,
          sourceReference: `iob-${iobWebhookLogId}`,
          earnedRewardsQueueLogId: earnedRewardsQueueLog.id,
        });
        Object.assign(earnedRewardsQueueLog, { awaitingRewardServiceAck: true });
        await earnedRewardsQueueLog.save();
      } catch (error) {
        Object.assign(earnedRewardsQueueLog, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: { error: error instanceof Error ? error.message : String(error) },
        });
        await earnedRewardsQueueLog.save();
        throw error;
      }
      eventWebhookData.type = data.type || null;
      eventWebhookData.rewards = data?.rewardPoints || null;
    } else {
      eventWebhookData.type = data.type || null;
      eventWebhookData.message = data.message || null;
    }

    return eventWebhookData;
  }

  public async processUnmappedEvents(
    customer: Customer,
    webhookData: IobDecryptedWebhookDataType,
  ): Promise<{ eventName: string; eventCreatedAt: DateTime }> {
    try {
      const eventData = {
        customerId: customer.id,
        webhookName: webhookData.event?.name,
      };

      const eventName = _.snakeCase(webhookData.event?.name);
      const iobEventWebhookData: Record<string, unknown> = this.mapKeyWithValue(webhookData);

      if (eventName) {
        await CleverTapQueue.send(
          Object.assign({}, eventData, {
            webhookData: iobEventWebhookData as IobWebhookEventAttributeType,
            step: CleverTapEventEnum.IOB_WEBHOOK,
            eventName: `iob_${eventName}`,
          }),
        );

        await MixPanelQueue.send(
          Object.assign({}, eventData, {
            webhookData: iobEventWebhookData as IobWebhookEventAttributeType,
            step: MixPanelEventsEnum.IOB_WEBHOOK,
            eventName: `iob_${eventName}`,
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

  private getEventCategory(eventName: IobWebhookEventNamesEnum): IobWebhookEventCategoryEnum | undefined {
    const cardActivationEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_LAST_SIX_DIGITS_AVAILABLE,
    ];

    const billingEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_GENERATE_STATEMENT,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_BILL_PAYMENT_PERCENTAGE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION,
    ];

    const paybillEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_CMS_UPDATE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAY_BILL_USING_FD_INITIATE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAY_BILL_USING_FD_SUCCESS,
    ];

    const cardManagementEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_BLOCK,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UNLOCK,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_FD_SUCCESS,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED,
    ];

    const closureEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
    ];

    const notificationEvents: IobWebhookEventNamesEnum[] = [
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION,
      IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NPA_BLOCK_CODE_NOTIFICATION,
    ];

    if (cardActivationEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.CARD_ACTIVATION;
    }
    if (billingEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.BILLING;
    }
    if (paybillEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.PAYBILL;
    }
    if (cardManagementEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.CARD_MANAGEMENT;
    }
    if (closureEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.CLOSURE;
    }
    if (notificationEvents.includes(eventName)) {
      return IobWebhookEventCategoryEnum.NOTIFICATION;
    }
    return undefined;
  }

  private mapKeyWithValue(
    source: Record<string, unknown>,
    target: Record<string, unknown> = {},
    parentKey?: string,
  ): Record<string, unknown> {
    if (!source) {
      return {};
    }

    const keysToIgnore = ['context', 'phone', 'email', 'address'];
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

  private async getEventStatusMapping(
    eventName: IobWebhookEventNamesEnum,
    webhookData: IobDecryptedWebhookDataType,
  ): Promise<EventStatusSubStatusMapping[]> {
    const eventType = webhookData.event?.data?.type;
    const eventStatus = webhookData.event?.data?.status;

    const baseQuery = EventStatusSubStatusMapping.query()
      .where(EventStatusSubStatusMapping.columnName('eventName'), eventName)
      .andWhere(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.IOB_NOVIO);

    if (eventType) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('eventType'), eventType);
    }
    if (eventStatus) {
      baseQuery.andWhere(EventStatusSubStatusMapping.columnName('eventStatus'), eventStatus);
    }

    return baseQuery;
  }
}

export default new IobWebhookQueue();
