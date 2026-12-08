import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SpenseOnboardingEventMapping } from 'Contracts/constants/Spense';
import { SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import {
  SpenseDecryptedDataType,
  SpenseDecryptedDataType10,
  SpenseDecryptedDataType18,
  SpenseDecryptedDataType25,
  SpenseDecryptedDataType27,
  SpenseDecryptedDataType28,
  SpenseDecryptedDataType29,
  SpenseDecryptedDataType30,
  SpenseDecryptedDataType32,
  SpenseDecryptedDropoffEventDataType,
  SpenseWebookEventAttributeType,
} from 'Contracts/types/Spense';
import { CountType } from 'Contracts/types/Core';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

const EventNameList = [
  'BANKING_ONBOARDING_AADHAAR',
  'BANKING_ONBOARDING_AADHAAR_EXPIRED',
  'BANKING_ONBOARDING_AADHAAR_EXPIRY',
  'BANKING_ONBOARDING_AADHAAR_INPUT',
  'BANKING_ONBOARDING_AADHAAR_VALIDATE',
  'BANKING_ONBOARDING_FUNDING_ACCOUNT_INPUT',
  'BANKING_ONBOARDING_EMAIL_INPUT',
  'BANKING_ONBOARDING_PAN_INPUT',
  'BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED',
  'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS',
  'BANKING_ONBOARDING_PAYMENT_REFUND',
  'BANKING_ONBOARDING_PAYMENT_REQUEST',
  'BANKING_ONBOARDING_NOMINEE',
  'BANKING_ONBOARDING_VKYC_ISSUE',
  'BANKING_ONBOARDING_VKYC_WEBLINK',
  'BANKING_ONBOARDING_VKYC_MAX_ATTEMPT',
  'BANKING_ONBOARDING_VKYC_SKIPPED',
  'BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH',
  'BANKING_ONBOARDING_ATTEMPT_FAILURE',
  'BANKING_ONBOARDING_CBS_BLOCKED',
  'BANKING_ONBOARDING_PAN_NOT_ALLOWED',
  'BANKING_ONBOARDING_PERMANENTLY_SUSPENDED',
  'BANKING_ONBOARDING_MISMATCH_CONTACT_INFO',
  'BANKING_ONBOARDING_BUSINESS_VALIDATION',
  'BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK',
  'BANKING_ONBOARDING_PHONE_BLACKLIST',
  'BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION',
  'BANKING_ONBOARDING_VKYC_STATUS',
  'BANKING_ONBOARDING_AADHAAR_NOT_ALLOWED',
  'BANKING_ONBOARDING_CIF_CREATE',
  'BANKING_ONBOARDING_FD_CREATE',
];

export default class SpenseWebhookRetryCtMpEvent extends BaseCommand {
  public static commandName = 'spense:webhook-retry-ct-mp-event';

  public static description = 'Replay Spense webhook logs to CleverTap and Mixpanel without timeline/status updates';

  @flags.string({ description: 'Start datetime (yyyy-MM-dd HH:mm:ss)' })
  public from: string;

  @flags.string({ description: 'End datetime (yyyy-MM-dd HH:mm:ss)' })
  public to: string;

  @flags.number({ description: 'Batch size' })
  public batchSize: number;

  @flags.number({ description: 'Timeline ID' })
  public timelineId: number;

  @flags.array({ description: 'Event names to filter, comma separated' })
  public eventNames: string[];

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESSOING STARTED');

    const fromValue = this.from ?? '2026-03-25 10:00:00';
    const toValue = this.to ?? '2026-03-25 19:40:00';

    const from = DateTime.fromFormat(fromValue, 'yyyy-MM-dd HH:mm:ss', { zone: 'Asia/Kolkata' });
    const to = DateTime.fromFormat(toValue, 'yyyy-MM-dd HH:mm:ss', { zone: 'Asia/Kolkata' });

    if (!from.isValid || !to.isValid) {
      process.exit(1);
    }
    const batchSize = Number(this.batchSize ?? 500);

    const [{ count }] = await CustomerSpenseTimeline.query()
      .pojo<CountType>()
      .count('*')
      .whereBetween(CustomerSpenseTimeline.columnName('createdAt'), [
        from.toUTC().toSQL() as string,
        to.toUTC().toSQL() as string,
      ])
      .if(this.timelineId, (query) =>
        query.andWhere(CustomerSpenseTimeline.columnName('id'), this.timelineId as number),
      )
      .if(this.eventNames && this.eventNames.length > 0, (query) =>
        query.andWhereIn(CustomerSpenseTimeline.columnName('eventName'), this.eventNames),
      )
      .if(!this.eventNames || this.eventNames.length === 0, (query) =>
        query.andWhereIn(CustomerSpenseTimeline.columnName('eventName'), EventNameList),
      );

    if (!count) {
      this.logger.info('No logs to process.');
      process.exit(1);
    }

    const loopSize = Math.ceil(count / batchSize);

    let processed = 0;
    let skipped = 0;

    for (let index = 0; index < loopSize; index++) {
      const logs = await CustomerSpenseTimeline.query()
        .select('*')
        .whereBetween(CustomerSpenseTimeline.columnName('createdAt'), [
          from.toUTC().toSQL() as string,
          to.toUTC().toSQL() as string,
        ])
        .if(this.timelineId, (query) =>
          query.andWhere(CustomerSpenseTimeline.columnName('id'), this.timelineId as number),
        )
        .if(this.eventNames && this.eventNames.length > 0, (query) =>
          query.andWhereIn(CustomerSpenseTimeline.columnName('eventName'), this.eventNames),
        )
        .if(!this.eventNames || this.eventNames.length === 0, (query) =>
          query.andWhereIn(CustomerSpenseTimeline.columnName('eventName'), EventNameList),
        )
        .orderBy(CustomerSpenseTimeline.columnName('createdAt'), 'asc')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, log] of logs.entries()) {
        try {
          const eventName = log.eventName;
          const webhookData = log.response;

          if (!eventName || !SpenseOnboardingEventMapping[eventName as SpenseEventNamesEnum]) {
            skipped += 1;
            this.logger.logUpdate(
              `PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)} | skipped non-onboarding`,
            );
            continue;
          }

          const customerCode = webhookData?.context?.attributes?.customerId;
          const customer = customerCode ? await Customer.findOneBy({ code: customerCode }) : null;
          if (!customer) {
            throw new Error('Customer not found');
          }

          await this.dispatchOnboardingAnalytics({
            customer,
            webhookData,
            webhookLogCreatedAt: log.createdAt,
            webhookLogId: log.id,
          });

          processed += 1;
        } catch (error) {}

        this.logger.logUpdate(
          `PROGRESS: ${Utils.getProgressBar(
            index * batchSize + entry + 1,
            count,
          )} | processed=${processed} skipped=${skipped}`,
        );
      }
    }
    this.logger.info(`SPENSE CT/MP REPLAY COMPLETED | processed=${processed}, skipped=${skipped}`);
  }

  private async dispatchOnboardingAnalytics({
    customer,
    webhookData,
    webhookLogCreatedAt,
    webhookLogId,
  }: {
    customer: Customer;
    webhookData: SpenseDecryptedDataType;
    webhookLogCreatedAt: DateTime;
    webhookLogId: number;
  }): Promise<void> {
    const eventName = webhookData.event?.name as SpenseEventNamesEnum;
    const statusSubStatusMapping = await this.getEventStatusMapping(eventName, webhookData);

    if (!statusSubStatusMapping?.length) {
      //   await this.sendFallback({ customerId: customer.id, webhookData, webhookLogCreatedAt, webhookLogId });
      return;
    }

    let selectedStatusSubStatusMapping = statusSubStatusMapping[0];
    if (
      [
        SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS,
        SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
        SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE,
      ].includes(eventName)
    ) {
      const message = webhookData?.event?.data?.message;
      if (message) {
        selectedStatusSubStatusMapping =
          statusSubStatusMapping.find(
            (mapping) => mapping?.eventMessage?.toLowerCase() === String(message).toLowerCase(),
          ) || selectedStatusSubStatusMapping;
      }
    }

    const eventData: Record<string, unknown> = {
      customerId: customer.id,
      webhookName: eventName,
      journeyType: webhookData.context?.attributes?.journeyType,
      webhookLogId,
    };

    const eventWebhookData: Record<string, unknown> = {};

    if (
      [
        SpenseEventNamesEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK,
        SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH,
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
      ].includes(eventName)
    ) {
      if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK) {
        Object.assign(eventWebhookData, {
          customerId: (webhookData?.event?.data as Record<string, unknown>)?.customer_id || null,
        });
      } else if (
        [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ].includes(eventName)
      ) {
        const thresholdData = webhookData?.event?.data as Record<string, unknown>;
        Object.assign(eventWebhookData, {
          type: thresholdData?.type || null,
          message: thresholdData?.message || null,
          value: thresholdData?.value || null,
          threshold: thresholdData?.threshold || null,
        });
      }
    } else if (
      [SpenseEventNamesEnum.BANKING_ONBOARDING_ACCOUNT, SpenseEventNamesEnum.BANKING_ONBOARDING_APPLICATION].includes(
        eventName,
      )
    ) {
      const isAccountEvent = eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_ACCOUNT;
      Object.assign(eventWebhookData, {
        ...(isAccountEvent && {
          fd_amount_selected: (webhookData.event?.data as Record<string, unknown>)?.type || null,
        }),
      });
    } else if (
      [
        SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL_BLACKLIST,
        SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL_INPUT,
        SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL,
      ].includes(eventName)
    ) {
      Object.assign(eventWebhookData, { email: webhookData.context?.email });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_NOMINEE) {
      Object.assign(eventWebhookData, {
        nominee_status:
          String(webhookData.event?.data?.message).toLowerCase() === 'nominee was updated' ? 'updated' : 'not updated',
      });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_WEBLINK) {
      Object.assign(eventWebhookData, {
        vkyc_link: (webhookData?.event?.data as Record<string, unknown>)?.url || null,
      });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const info = (webhookData?.event?.data as Record<string, any>)?.info;
      const transactionEventsData = info?.transaction_events?.data;
      const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
      const linkExpiryTimestamp = info?.weblink?.linkExpiryTimestamp;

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
      const rawData = webhookData.event?.data as Record<string, unknown>;
      Object.assign(eventWebhookData, {
        code: rawData?.code || null,
        type: rawData?.type || null,
        message: rawData?.message || null,
        spenseCreatedAt: webhookData?.event?.created_at || null,
      });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE) {
      const rawData = webhookData.event?.data as Record<string, unknown>;
      const addresses = (rawData?.address as Array<Record<string, unknown>>) || [];
      Object.assign(eventWebhookData, {
        cif_status: rawData?.type || null,
        dob: rawData?.dob || null,
        current_city: addresses.find((address) => address.category === 'COMMUNICATION')?.city || null,
        permanent_city: addresses.find((address) => address.category === 'PERMANENT')?.city || null,
        gender: rawData?.gender || null,
        type: rawData?.type || null,
        message: rawData?.message || null,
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
      ].includes(eventName)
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
          status: (webhookData.event?.data as Record<string, unknown>)?.status || null,
        });
      }
    } else if (
      [
        SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRED,
        SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR,
      ].includes(eventName)
    ) {
      const rawData = webhookData.event?.data as Record<string, unknown>;
      Object.assign(eventWebhookData, {
        code: rawData?.code || null,
        type: rawData?.type || null,
        message: rawData?.message || null,
        spenseCreatedAt: webhookData?.event?.created_at || null,
      });

      if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR) {
        const aadhaarValidationTime = webhookData?.event?.created_at
          ? DateTime.fromISO(webhookData.event.created_at).isValid
            ? DateTime.fromISO(webhookData.event.created_at).setZone('Asia/Kolkata')
            : DateTime.fromJSDate(new Date(webhookData.event.created_at)).setZone('Asia/Kolkata')
          : DateTime.now();
        if (aadhaarValidationTime) {
          Object.assign(eventWebhookData, {
            vkycEndTime: aadhaarValidationTime.plus({ hours: 72 }).toISO(),
          });
        }
      }
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED) {
      Object.assign(eventWebhookData, {
        status: (webhookData.event as SpenseDecryptedDropoffEventDataType)?.data?.status || null,
        message: webhookData?.event?.data?.message || null,
      });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO) {
      Object.assign(eventWebhookData, {
        code: (webhookData.event as SpenseDecryptedDropoffEventDataType)?.data?.code || null,
      });
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION) {
      const rawData = webhookData.event?.data as Record<string, unknown>;
      Object.assign(eventWebhookData, {
        code: rawData?.code || null,
        type: rawData?.type || null,
        status: rawData?.status || null,
        message: rawData?.message || null,
      });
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
      Object.assign(eventWebhookData, {
        type: webhookData?.event?.data?.type || null,
        message: webhookData?.event?.data?.message || null,
      });
    }

    if (eventName !== SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
      const webhookDataAttributes = this.mapKeyWithValue(webhookData as unknown as Record<string, unknown>);
      Object.assign(eventWebhookData, webhookDataAttributes);
    }

    const timestamp = webhookLogCreatedAt;

    if (selectedStatusSubStatusMapping.cleverTapEventName) {
      await CleverTapQueue.send({
        ...eventData,
        webhookData: eventWebhookData as SpenseWebookEventAttributeType,
        step: CleverTapEventEnum.CT_SPENSE_WEBHOOK_RETRY,
        eventName: selectedStatusSubStatusMapping.cleverTapEventName,
        timestamp,
      });
    }

    if (selectedStatusSubStatusMapping.mixPanelEventName) {
      await MixPanelQueue.send({
        ...eventData,
        webhookData: eventWebhookData as SpenseWebookEventAttributeType,
        step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK_RETRY,
        eventName: selectedStatusSubStatusMapping.mixPanelEventName,
        timestamp,
      });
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

  private async getEventStatusMapping(
    eventName: SpenseEventNamesEnum,
    webhookData: SpenseDecryptedDataType,
  ): Promise<EventStatusSubStatusMapping[]> {
    const eventCode = (webhookData.event?.data as { code?: string })?.code;
    const eventType = webhookData.event?.data?.type;
    const eventStatus = (webhookData.event?.data as { status?: string })?.status;

    const baseQuery = EventStatusSubStatusMapping.query()
      .where(EventStatusSubStatusMapping.columnName('eventName'), eventName)
      .andWhere(EventStatusSubStatusMapping.columnName('lenderId'), LenderEnum.CREDILIO_GILD);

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
