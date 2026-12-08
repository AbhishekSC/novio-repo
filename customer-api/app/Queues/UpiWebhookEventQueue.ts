import { DateTime } from 'luxon';
import UpiTransaction from 'App/Models/UpiTransaction';
import UpiWebhookEventLog from 'App/Models/UpiWebhookEventLog';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import {
  OliveUpiApiFeatureEnum,
  OliveUpiApiSubFeatureEnum,
  UpiWebhookEventQueueEventEnum,
} from 'Contracts/enums/OliveUpi';
import _ from 'lodash';
import CleverTapQueue from './CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from './MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';

type PayloadType = { upiWebhookEventLogId: string };

class UpiWebhookEventQueue extends BaseKafkaQueue<PayloadType> {
  public static readonly keysToRemove = ['collect_by_vpa', 'payer_vpa', 'payee_vpa'];

  protected async storeError({ upiWebhookEventLogId }: PayloadType, error: unknown): Promise<void> {
    await UpiWebhookEventLog.validateUpdate(upiWebhookEventLogId, {
      error: true,
      errorAt: DateTime.local().toUTC(),
      errorDetails: {
        message: this.normalizeError(error),
      },
    });
  }

  public async send(payload: {
    customerId: number;
    upiTransactionId: string;
    oliveUpiWebhookLogId: number;
  }): Promise<void> {
    const upiWebhookEventLog = await UpiWebhookEventLog.validateCreate({
      customerId: payload.customerId,
      upiTransactionId: payload.upiTransactionId,
      payload: payload,
      processed: false,
      error: false,
    });
    try {
      await this.add({ upiWebhookEventLogId: upiWebhookEventLog.id });
    } catch (error) {
      throw error;
    }
  }

  public async retry({ upiWebhookEventLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ upiWebhookEventLogId });
    } catch (error) {
      await this.storeError({ upiWebhookEventLogId }, error);
    }
  }

  protected async process({ upiWebhookEventLogId }: PayloadType): Promise<boolean> {
    try {
      const upiWebhookEventLog = await UpiWebhookEventLog.find(upiWebhookEventLogId);

      if (!upiWebhookEventLog) {
        return false;
      }

      const upiTransaction = await UpiTransaction.find(upiWebhookEventLog.upiTransactionId);

      if (!upiTransaction) {
        throw 'UPI transaction not found';
      }

      let eventName: UpiWebhookEventQueueEventEnum | null = null;
      let webhookEventPayload = {
        novio_id: upiTransaction.novioId,
      };

      const customer = await Customer.find(upiTransaction.customerId);

      switch (true) {
        case upiTransaction.apiFeature === OliveUpiApiFeatureEnum.DEBIT_PAYMENT &&
          upiTransaction.apiSubFeature === OliveUpiApiSubFeatureEnum.PAYMENTS:
          eventName = UpiWebhookEventQueueEventEnum.UPI_API_PAYMENT;
          webhookEventPayload = Object.assign(webhookEventPayload, {
            result: upiTransaction.result,
            txn_id: upiTransaction.txnId,
            rrn: upiTransaction.rrn,
            amount: upiTransaction.amount,
            payment_type: upiTransaction.payeeMcc === '0000' ? 'P2P' : 'P2M',
            purpose_code: upiTransaction.purposeCode,
            init_mode: upiTransaction.initmode,
            payer_account_type: upiTransaction.payerAccountType,
            payer_bank_ifsc: upiTransaction.payerIfsc,
            is_novio_card_txn: upiTransaction.isNovioCardTxn,
            novio_card_issuer: upiTransaction.novioCardIssuer,
            payee_account_type: upiTransaction.payeeAccountType,
            payee_bank_ifsc: upiTransaction.payeeIfsc,
            error_message: upiTransaction.errorMessage,
            payee_code: upiTransaction.payeeMcc,
            result_code: upiTransaction.code,
            ...(upiTransaction.isFirstUpiPayment ? { first_upi_payment: true } : { is_repeated_upi_payment: true }),
            is_first_novio_card_payment: upiTransaction.isFirstNovioCreditTransaction,
            event_timestamp: upiTransaction.createdAt.toFormat('yyyy-MM-dd HH:mm:ss'),
            is_upi_lite_payment: upiTransaction?.purposeCode === '44' ? true : false,
            upi_status: customer?.upiStatus,
            is_novio_card_linked: upiTransaction.isNovioCardLinked,
          });
          break;

        case upiTransaction.apiFeature === OliveUpiApiFeatureEnum.CREDIT_PAYMENT:
          eventName = UpiWebhookEventQueueEventEnum.UPI_API_PAYMENT_RECEIVED;
          webhookEventPayload = Object.assign(webhookEventPayload, {
            rrn: upiTransaction.rrn,
            amount: upiTransaction.amount,
            result: upiTransaction.result,
            txn_id: upiTransaction.txnId,
            payee_bank_ifsc: upiTransaction.payeeIfsc,
            payer_bank_ifsc: upiTransaction.payerIfsc,
            credit_timestamp: upiTransaction.timestamp
              ? upiTransaction.timestamp.toFormat('yyyy-MM-dd HH:mm:ss')
              : DateTime.local().toFormat('yyyy-MM-dd HH:mm:ss'),
          });
          break;

        case [OliveUpiApiFeatureEnum.ACCOUNT_LINKED, OliveUpiApiFeatureEnum.VPA_UPDATED].includes(
          upiTransaction.apiFeature,
        ): {
          eventName = UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED;
          webhookEventPayload = Object.assign(webhookEventPayload, {
            account_type: upiTransaction.accountType,
            bank_name: upiTransaction.bankName,
            ifsc_code: upiTransaction.bankIfsc,
            is_novio_card_linked: upiTransaction.isNovioCardLinked,
            novio_card_issuer: upiTransaction.novioCardIssuer,
            account_number: upiTransaction.accountNumber,
            is_first_account_linked: upiTransaction.isFirstAccountLinked,
            mobile_number: upiTransaction.mobile,
            link_timestamp: upiTransaction.timestamp
              ? upiTransaction.timestamp.toFormat('yyyy-MM-dd HH:mm:ss')
              : DateTime.local().toFormat('yyyy-MM-dd HH:mm:ss'),
            upi_status: customer?.upiStatus,
          });
          break;
        }

        case upiTransaction.apiSubFeature === OliveUpiApiSubFeatureEnum.UPI_LITE:
          eventName = UpiWebhookEventQueueEventEnum.UPI_API_LITE_ACTION;
          webhookEventPayload = Object.assign(webhookEventPayload, {
            lite_subtype: upiTransaction.liteSubType,
            purpose_code: upiTransaction.purposeCode,
            ifsc_code: upiTransaction.payerIfsc,
            amount: upiTransaction.amount,
            result: upiTransaction.result,
            result_code: upiTransaction.code,
            error_message: upiTransaction.errorMessage,
            rrn: upiTransaction.rrn,
            txn_id: upiTransaction.txnId,
            ...(upiTransaction.payeeMcc ? { payee_code: upiTransaction.payeeMcc } : {}),
            ...(upiTransaction.payeeAccountType ? { payee_account_type: upiTransaction.payeeAccountType } : {}),
            ...(upiTransaction.payeeIfsc ? { payee_bank_ifsc: upiTransaction.payeeIfsc } : {}),
            timestamp: upiTransaction.timestamp
              ? upiTransaction.timestamp.toFormat('yyyy-MM-dd HH:mm:ss')
              : DateTime.local().toFormat('yyyy-MM-dd HH:mm:ss'),
            upi_status: customer?.upiStatus,
            is_novio_card_linked: upiTransaction.isNovioCardLinked,
          });
          break;

        case [OliveUpiApiFeatureEnum.COLLECT_REQUEST, OliveUpiApiFeatureEnum.COLLECT_PAYMENT].includes(
          upiTransaction.apiFeature,
        ):
          eventName = UpiWebhookEventQueueEventEnum.UPI_API_COLLECT;
          webhookEventPayload = Object.assign(webhookEventPayload, {
            collect_status: upiTransaction.collectStatus,
            txn_id: upiTransaction.txnId,
            rrn: upiTransaction.rrn,
            amount: upiTransaction.amount,
            collect_by_vpa: upiTransaction.payeeVpa,
            payer_vpa: upiTransaction.payerVpa,
            expiry_time: upiTransaction.expiryTime,
            result_code: upiTransaction.code,
            event_timestamp: upiTransaction.timestamp
              ? upiTransaction.timestamp.toFormat('yyyy-MM-dd HH:mm:ss')
              : DateTime.local().toFormat('yyyy-MM-dd HH:mm:ss'),
            upi_status: customer?.upiStatus,
            is_novio_card_linked: upiTransaction.isNovioCardLinked,
          });
          break;
      }

      if (!eventName) {
        await UpiWebhookEventLog.validateUpdate(upiWebhookEventLog.id, {
          processed: true,
          processedAt: DateTime.local().toUTC(),
          remarks: `No analytics event mapping found for api feature ${upiTransaction.apiFeature}`,
        });

        return true;
      }

      await CleverTapQueue.send({
        step: CleverTapEventEnum.CT_UPI_API_WEBHOOK,
        upiWebhookData: webhookEventPayload,
        customerId: upiTransaction.customerId,
        eventName: eventName,
      });
      const mixpanelData = this.filterData(webhookEventPayload);

      await MixPanelQueue.send({
        step: MixPanelEventsEnum.MP_UPI_API_WEBHOOK,
        eventName: eventName,
        customerId: upiTransaction.customerId,
        upiWebhookData: mixpanelData,
      });
      await UpiWebhookEventLog.validateUpdate(upiWebhookEventLog.id, {
        processed: true,
        processedAt: DateTime.local().toUTC(),
        error: false,
      });

      return true;
    } catch (error) {
      await this.storeError({ upiWebhookEventLogId }, error);
      return false;
    }
  }

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(eventData)) {
      if (UpiWebhookEventQueue.keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && _.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        data[key] = value;
      }
    }

    return data;
  }

  private normalizeError(error: unknown): string {
    if (typeof error === 'string') {
      return error;
    }

    if (error instanceof Error) {
      return error.message;
    }

    if (Array.isArray(error) || (error && typeof error === 'object')) {
      return Utils.collectionToString(error as Record<string, unknown> | Record<string, unknown>[]);
    }

    return String(error);
  }
}

export default new UpiWebhookEventQueue();
