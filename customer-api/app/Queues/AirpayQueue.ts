import Event from '@ioc:Adonis/Core/Event';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import {
  AirpayTransactionPaymentStatusEnum,
  AirpayTransactionProductTypeEnum,
  AirpayTransactionStatusEnum,
} from 'Contracts/enums/Airpay';
import { AirpayProductTransactionStatusMapping } from 'Contracts/constants/ValuePack';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import AirpayApiService from './../../app/Libraries/Airpay';
import Utils from 'App/Utils/Utils';
import AirpayService from 'App/Services/PaymentGateway/AirpayService';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';

type PayloadType = { airpayWebhookLogId: number };

class AirpayQueue extends BaseKafkaQueue<PayloadType> {
  private getErrorMessage(error: unknown): string {
    const typedError = error as Error & {
      messages?: string | Record<string, unknown> | Record<string, unknown>[] | null;
    };

    return Utils.collectionToString(typedError.messages || typedError.message || String(error));
  }

  protected async storeError({ airpayWebhookLogId }: PayloadType, error: string): Promise<void> {
    await PaymentWebhookLog.updateOneBy(
      { id: airpayWebhookLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      },
    );
  }

  public async send(options: Partial<AirpayTransactionCallbackApiResponseType>): Promise<void> {
    const airpayWebhookLog = await PaymentWebhookLog.create({
      response: options,
      retryCount: 0,
      paymentGateway: PaymentGatewayEnum.AIRPAY,
    });

    try {
      await this.add({ airpayWebhookLogId: airpayWebhookLog.id });
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      await this.storeError({ airpayWebhookLogId: airpayWebhookLog.id }, errorMessage);
    }
  }

  public async retry({ airpayWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ airpayWebhookLogId });
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      await this.storeError({ airpayWebhookLogId }, errorMessage);
    }
  }

  public async process({ airpayWebhookLogId }: PayloadType): Promise<boolean> {
    await Utils.addRandomDelay();
    const startTime = process.hrtime.bigint();
    const airpayWebhookLog = await PaymentWebhookLog.find(airpayWebhookLogId);

    if (!airpayWebhookLog) {
      return false;
    }

    try {
      if (!airpayWebhookLog || !airpayWebhookLog.response) {
        throw 'Response not received in webhook callback';
      }

      const airpayWebhookCallbackResponse = airpayWebhookLog.response;

      const orderId = airpayWebhookCallbackResponse.TRANSACTIONID as string;
      if (!orderId) {
        throw 'order id not found in webhook callback';
      }

      Object.assign(airpayWebhookLog, {
        orderId,
      });

      await airpayWebhookLog.save();

      const customerPaymentTransaction = await PaymentTransaction.query()
        .where(PaymentTransaction.queryColumn('orderId'), orderId)
        .first();

      if (!customerPaymentTransaction) {
        throw 'transaction not found';
      }

      const airpayWebhookTransactionStatus =
        airpayWebhookCallbackResponse.TRANSACTIONSTATUS as AirpayTransactionStatusEnum;
      const airpayWebhookTransactionPaymentStatus =
        airpayWebhookCallbackResponse.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum;
      const newTransactionStatus = this.getTransactionStatus(
        airpayWebhookTransactionStatus,
        airpayWebhookTransactionPaymentStatus,
      );
      const previousTransactionPaymentStatus =
        (customerPaymentTransaction.meta?.transactionCallbackResponse
          ?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum) ||
        (customerPaymentTransaction.meta?.transactionStatusUpdateResponse
          ?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum);

      await this.handleChargeBackAnalyticsEvent({
        txn: customerPaymentTransaction,
        previousTransactionPaymentStatus,
        transactionPaymentStatus: airpayWebhookTransactionPaymentStatus,
        transactionStatus: newTransactionStatus,
        amountPaid: Number(airpayWebhookCallbackResponse.AMOUNT),
      });

      if (customerPaymentTransaction.transactionStatus === PaymentTransactionStatusEnum.CANCELLED) {
        Object.assign(airpayWebhookLog, {
          processed: true,
          processedAt: DateTime.local(),
          error: false,
          errorDetails: 'Transaction cancelled, Webhook not processed',
        });

        await airpayWebhookLog.save();
        await airpayWebhookLog.save();
        MonitoringService.logMetric({
          code: MonitoringCode.AIRPAY_WEBHOOK_CALLBACK_PROCESS,
          status: 'success',
          responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
          payload: {
            airpayWebhookLogId,
            orderId,
            customerId: customerPaymentTransaction.customerId,
            transactionId: customerPaymentTransaction.id,
            productType: customerPaymentTransaction.productType,
          },
          response: { transactionStatus: newTransactionStatus },
        });
        return true;
      }

      if (
        [
          AirpayTransactionProductTypeEnum.REWARD,
          AirpayTransactionProductTypeEnum.NOVIO_SCORE,
          AirpayTransactionProductTypeEnum.FLIGHT_BOOKING,
        ].includes(customerPaymentTransaction.productType)
      ) {
        if (customerPaymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
          await AirpayService.handleAirpayBookingStatusUpdate({
            transactionId: customerPaymentTransaction.id,
            response: airpayWebhookCallbackResponse,
            isCallback: true,
          });
        } else {
          await AirpayService.handleAirpayStatusUpdate({
            transactionId: customerPaymentTransaction.id,
            response: airpayWebhookCallbackResponse,
            isCallback: true,
          });
        }

        Object.assign(airpayWebhookLog, {
          processed: true,
          processedAt: DateTime.local(),
          error: false,
        });
        await airpayWebhookLog.save();
        MonitoringService.logMetric({
          code: MonitoringCode.AIRPAY_WEBHOOK_CALLBACK_PROCESS,
          status: 'success',
          responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
          payload: {
            airpayWebhookLogId,
            orderId,
            customerId: customerPaymentTransaction.customerId,
            transactionId: customerPaymentTransaction.id,
            productType: customerPaymentTransaction.productType,
          },
          response: { transactionStatus: newTransactionStatus },
        });
        return true;
      }
      let status = newTransactionStatus;
      let isTransactionRefunded = customerPaymentTransaction.isRefunded;
      let isRefundSuccess = customerPaymentTransaction.meta?.isRefundSuccess ?? false;
      let wasTransactionSuccessfull = customerPaymentTransaction.wasSuccess;
      let canTriggerEvent = true;
      let refundInitiationDate;
      let refundSuccessDate;
      if (isTransactionRefunded) {
        throw 'Already Refunded';
      }

      const existingTransactionStatus = customerPaymentTransaction.transactionStatus;

      if (
        ![PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS, PaymentTransactionStatusEnum.PENDING].includes(
          existingTransactionStatus,
        )
      ) {
        const existingTransactionMetaStatus =
          (customerPaymentTransaction.meta?.transactionCallbackResponse
            ?.TRANSACTIONSTATUS as AirpayTransactionStatusEnum) ||
          (customerPaymentTransaction.meta?.transactionStatusUpdateResponse
            ?.TRANSACTIONSTATUS as AirpayTransactionStatusEnum);

        const existingTransactionPaymentStatus =
          (customerPaymentTransaction.meta?.transactionCallbackResponse
            ?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum) ||
          (customerPaymentTransaction.meta?.transactionStatusUpdateResponse
            ?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum);

        const existingTransactionAnyOtherPaymentStatus =
          existingTransactionStatus === PaymentTransactionStatusEnum.OTHER &&
          existingTransactionMetaStatus !== AirpayTransactionStatusEnum.Success;

        const newTransactionAnyOtherPaymentStatus = ![
          PaymentTransactionStatusEnum.SUCCESS,
          PaymentTransactionStatusEnum.FAILED,
          PaymentTransactionStatusEnum.CANCEL,
        ].includes(newTransactionStatus);

        if (
          [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
            existingTransactionPaymentStatus as AirpayTransactionPaymentStatusEnum,
          )
        ) {
          if (
            newTransactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
            existingTransactionStatus === PaymentTransactionStatusEnum.SUCCESS
          ) {
            status = existingTransactionStatus;
            canTriggerEvent = false;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.REFUND) {
            status = PaymentTransactionStatusEnum.REFUND;
            wasTransactionSuccessfull = true;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.OTHER) {
            status = PaymentTransactionStatusEnum.OTHER;
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            isTransactionRefunded = true;
            wasTransactionSuccessfull = true;
          } else {
            wasTransactionSuccessfull = true;
          }
        }

        if (
          existingTransactionStatus === PaymentTransactionStatusEnum.REFUND &&
          airpayWebhookTransactionStatus === AirpayTransactionStatusEnum.Success
        ) {
          if (
            [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
              airpayWebhookTransactionPaymentStatus as AirpayTransactionPaymentStatusEnum,
            )
          ) {
            status = PaymentTransactionStatusEnum.SUCCESS;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.REFUND) {
            status = existingTransactionStatus;
            canTriggerEvent = false;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.OTHER) {
            status = PaymentTransactionStatusEnum.REFUND;
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            isTransactionRefunded = true;
          }
        } else if (
          existingTransactionStatus === PaymentTransactionStatusEnum.REFUND &&
          airpayWebhookTransactionStatus === AirpayTransactionStatusEnum.Success
          // check and remove this condition if not required
        ) {
          status = existingTransactionStatus;
          canTriggerEvent = false;
        }

        if (
          this.isSuccessStatusAndOtherPaymentStatus(existingTransactionMetaStatus, existingTransactionPaymentStatus) &&
          airpayWebhookTransactionStatus === AirpayTransactionStatusEnum.Success
        ) {
          if (
            [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
              airpayWebhookTransactionPaymentStatus as AirpayTransactionPaymentStatusEnum,
            )
          ) {
            status = PaymentTransactionStatusEnum.SUCCESS;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.REFUND) {
            status = PaymentTransactionStatusEnum.REFUND;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.OTHER) {
            status = existingTransactionStatus;
            canTriggerEvent = false;
          }
        } else if (
          this.isSuccessStatusAndOtherPaymentStatus(existingTransactionMetaStatus, existingTransactionPaymentStatus) &&
          airpayWebhookTransactionStatus !== AirpayTransactionStatusEnum.Success
        ) {
          status = existingTransactionStatus;
          canTriggerEvent = false;
        }

        if (
          [PaymentTransactionStatusEnum.CANCEL, PaymentTransactionStatusEnum.FAILED].includes(
            existingTransactionStatus,
          ) &&
          airpayWebhookTransactionStatus === AirpayTransactionStatusEnum.Success
        ) {
          if (
            [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
              airpayWebhookTransactionPaymentStatus as AirpayTransactionPaymentStatusEnum,
            )
          ) {
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            status = existingTransactionStatus;
            canTriggerEvent = false;
            isTransactionRefunded = true;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.REFUND) {
            status = PaymentTransactionStatusEnum.REFUND;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.OTHER) {
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            status = existingTransactionStatus;
            canTriggerEvent = false;
            isTransactionRefunded = true;
          }
        } else if (
          [PaymentTransactionStatusEnum.CANCEL, PaymentTransactionStatusEnum.FAILED].includes(
            existingTransactionStatus,
          ) &&
          airpayWebhookTransactionStatus !== AirpayTransactionStatusEnum.Success
        ) {
          status = existingTransactionStatus;
          canTriggerEvent = false;
        }

        if (
          existingTransactionAnyOtherPaymentStatus &&
          airpayWebhookTransactionStatus === AirpayTransactionStatusEnum.Success
        ) {
          if (
            [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
              airpayWebhookTransactionPaymentStatus as AirpayTransactionPaymentStatusEnum,
            )
          ) {
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            status = existingTransactionStatus;
            isTransactionRefunded = true;
            canTriggerEvent = false;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.REFUND) {
            status = PaymentTransactionStatusEnum.REFUND;
          } else if (newTransactionStatus === PaymentTransactionStatusEnum.OTHER) {
            const refundResponse = await AirpayApiService.initiateTransactionRefund(
              customerPaymentTransaction.customerId,
              customerPaymentTransaction,
            );
            isRefundSuccess = refundResponse.isRefundSuccess ?? false;
            status = existingTransactionStatus;
            isTransactionRefunded = true;
            canTriggerEvent = false;
          }
        } else if (
          existingTransactionAnyOtherPaymentStatus &&
          [PaymentTransactionStatusEnum.CANCEL, PaymentTransactionStatusEnum.FAILED].includes(newTransactionStatus)
        ) {
          status = newTransactionStatus;
        } else if (existingTransactionAnyOtherPaymentStatus && newTransactionAnyOtherPaymentStatus) {
          status = existingTransactionStatus;
          canTriggerEvent = false;
        }
      }

      const paymentTransactionMeta = Object.assign({}, customerPaymentTransaction.meta, {
        transactionCallbackResponse: airpayWebhookCallbackResponse,
        isRefundSuccess,
        refundInitiationDate,
        refundSuccessDate,
      });

      const paymentChannelMode = airpayWebhookCallbackResponse?.CHMOD;
      const paymentChannel = (paymentChannelMode as keyof typeof PaymentChannel) ?? null;
      const modeOfPayment = PaymentChannel[paymentChannel] || null;
      await PaymentTransaction.updateOneBy(
        { id: customerPaymentTransaction.id },
        {
          transactionStatus: status,
          isRefunded: isTransactionRefunded,
          wasSuccess: wasTransactionSuccessfull,
          meta: paymentTransactionMeta,
          modeOfPayment,
        },
      );

      if (customerPaymentTransaction.productType === AirpayTransactionProductTypeEnum.VALUE_PACK) {
        await this.processValuePack({
          txn: customerPaymentTransaction,
          orderId,
          webhookCallbackResponse: airpayWebhookCallbackResponse,
          isRefunded: isTransactionRefunded,
          wasSuccess: wasTransactionSuccessfull,
          canTriggerEvent,
          status,
          meta: paymentTransactionMeta,
        });
      }

      Object.assign(airpayWebhookLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await airpayWebhookLog.save();

      MonitoringService.logMetric({
        code: MonitoringCode.AIRPAY_WEBHOOK_CALLBACK_PROCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: {
          airpayWebhookLogId,
          orderId,
          customerId: customerPaymentTransaction.customerId,
          transactionId: customerPaymentTransaction.id,
          productType: customerPaymentTransaction.productType,
        },
        response: { transactionStatus: status },
      });

      return true;
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      MonitoringService.logMetric({
        code: MonitoringCode.AIRPAY_WEBHOOK_CALLBACK_PROCESS,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { airpayWebhookLogId },
        error: {
          message: errorMessage,
        },
      });
      await this.storeError({ airpayWebhookLogId: airpayWebhookLog.id }, errorMessage);
    }

    return true;
  }

  public async handleChargeBackAnalyticsEvent({
    txn,
    previousTransactionPaymentStatus,
    transactionPaymentStatus,
    transactionStatus,
    amountPaid,
  }: {
    txn: PaymentTransaction;
    previousTransactionPaymentStatus?: AirpayTransactionPaymentStatusEnum;
    transactionPaymentStatus: string;
    transactionStatus: PaymentTransactionStatusEnum;
    amountPaid: number;
  }): Promise<void> {
    if (
      transactionPaymentStatus?.toLowerCase() !== AirpayTransactionPaymentStatusEnum.CHARGEBACK.toLowerCase() ||
      previousTransactionPaymentStatus?.toLowerCase() === AirpayTransactionPaymentStatusEnum.CHARGEBACK.toLowerCase()
    ) {
      return;
    }

    await this.emitChargeBackAnalyticsEvent({
      txn,
      transactionPaymentStatus,
      transactionStatus,
      amountPaid,
    });
  }

  public getTransactionStatus(
    transactionStatus: AirpayTransactionStatusEnum,
    transactionPaymentStatus: AirpayTransactionPaymentStatusEnum,
  ): PaymentTransactionStatusEnum {
    let status = AirpayProductTransactionStatusMapping[transactionStatus];
    if (
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      [
        AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.CHARGEBACK.toLowerCase(),
      ].includes(transactionPaymentStatus.toLowerCase())
    ) {
      status = PaymentTransactionStatusEnum.REFUND;
    } else if (this.isSuccessStatusAndOtherPaymentStatus(transactionStatus, transactionPaymentStatus)) {
      status = PaymentTransactionStatusEnum.OTHER;
    }

    return status;
  }

  public isSuccessStatusAndOtherPaymentStatus(
    transactionStatus: AirpayTransactionStatusEnum,
    transactionPaymentStatus: AirpayTransactionPaymentStatusEnum,
  ): boolean {
    return (
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      ![
        AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.CHARGEBACK.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.RISK.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.SUCCESS.toLowerCase(),
      ].includes(transactionPaymentStatus.toLowerCase())
    );
  }

  public async emitChargeBackAnalyticsEvent({
    txn,
    transactionPaymentStatus,
    transactionStatus,
    amountPaid,
  }: {
    txn: PaymentTransaction;
    transactionPaymentStatus: string;
    transactionStatus: PaymentTransactionStatusEnum;
    amountPaid: number;
  }): Promise<void> {
    if (AirpayTransactionPaymentStatusEnum.CHARGEBACK.toLowerCase() !== transactionPaymentStatus?.toLowerCase()) {
      return;
    }

    try {
      await CleverTapQueue.send({
        step: CleverTapEventEnum.AIRPAY_CHARGEBACK,
        customerId: txn.customerId,
        orderId: txn.orderId,
        productType: txn.productType,
        amountPaid,
        transactionStatus,
        transactionPaymentStatus,
      });
    } catch (error) {
      console.error(`Failed to send CleverTap Airpay charge back event for transaction ${txn.id}:`, error);
    }

    try {
      await this.sendChargeBackAlertEmail({ txn, amountPaid, transactionStatus, transactionPaymentStatus });
    } catch (error) {
      console.error(`Failed to send charge-back alert email for transaction ${txn.id}:`, error);
    }

    try {
      await MixPanelQueue.send({
        step: MixPanelEventsEnum.AIRPAY_CHARGEBACK,
        customerId: txn.customerId,
        orderId: txn.orderId,
        productType: txn.productType,
        amountPaid,
        transactionStatus,
        transactionPaymentStatus,
      });
    } catch (error) {
      console.error(`Failed to send MixPanel Airpay charge back event for transaction ${txn.id}:`, error);
    }
  }

  public async sendChargeBackAlertEmail({
    txn,
    amountPaid,
    transactionStatus,
    transactionPaymentStatus,
  }: {
    txn: PaymentTransaction;
    amountPaid: number;
    transactionStatus: PaymentTransactionStatusEnum;
    transactionPaymentStatus: string;
  }): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.AIRPAY_CHARGEBACK_ALERT,
      email: ['aman.mittal@credilio.in'],
      params: {
        subject: `Airpay Charge-Back Alert - Order ${txn.orderId}`,
        orderId: txn.orderId,
        customerId: txn.customerId,
        productType: txn.productType,
        amountPaid,
        transactionStatus,
        transactionPaymentStatus,
      },
    };
    await EmailQueue.send(emailOptions);
  }

  private async processValuePack({
    txn,
    orderId,
    webhookCallbackResponse,
    isRefunded,
    wasSuccess,
    canTriggerEvent,
    status,
    meta,
  }: {
    txn: PaymentTransaction;
    orderId: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webhookCallbackResponse: any;
    isRefunded: boolean;
    wasSuccess: boolean;
    canTriggerEvent: boolean;
    status: PaymentTransactionStatusEnum;
    meta: PaymentTransactionMetaType;
  }): Promise<void> {
    let customerValuePack = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), txn.customerId)
      .andWhere(CustomerValuePack.queryColumn('orderId'), txn.orderId)
      .first();

    if (!customerValuePack) {
      if (status === PaymentTransactionStatusEnum.SUCCESS) {
        customerValuePack = await CustomerValuePack.validateCreate({
          customerId: txn.customerId,
          valuePackId: txn.valuePackId,
          valuePack: meta.valuePack,
          transactionStatus: PaymentTransactionStatusEnum.PENDING,
          retryCount: 0,
          price: Number(webhookCallbackResponse.AMOUNT),
          orderId,
          isRefunded,
          wasSuccess,
          transactionId: txn.id,
          meta: {
            termsAcceptanceDate: DateTime.local().toUTC().toSQL() as unknown as string,
          },
          isTermsAccepted: true,
        });

        Event.emit('thriwe:purchase_value_pack', {
          customerValuePackId: customerValuePack.id,
        });
      }
    } else {
      await CustomerValuePack.updateOneBy(
        { orderId },
        {
          transactionStatus: status,
          isRefunded,
          wasSuccess,
        },
      );
    }

    if (
      !(
        webhookCallbackResponse.TRANSACTIONSTATUS === txn.meta.transactionCallbackResponse?.TRANSACTIONSTATUS &&
        webhookCallbackResponse.TRANSACTIONPAYMENTSTATUS ===
          txn.meta.transactionCallbackResponse?.TRANSACTIONPAYMENTSTATUS
      ) &&
      canTriggerEvent
    ) {
      Event.emit('clevertap:value_pack_payment_status', {
        customerId: txn.customerId,
        orderId,
      });

      Event.emit('singular:value_pack_payment_status', {
        customerId: txn.customerId,
        orderId,
      });

      Event.emit('clevertap:value_pack_payment_status_pg', {
        customerId: txn.customerId,
        orderId,
      });
    }
  }
}

export default new AirpayQueue();
