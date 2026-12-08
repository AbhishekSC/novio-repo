import { KafkaTopic } from '#contracts/enums/kafka_topic';
import CommonHelper from '#helpers/common';
import UpiCustomerDetail from '#models/upi_customer_detail';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import crypto from 'node:crypto';
import env from '#start/env';
import { type UpiWebhookParamsType } from '#producers/upi_webhook_producer';
import UpiWebhookLog from '#models/upi_webhook_log';
import { DateTime } from 'luxon';
import { type UpiWebhookPayloadType } from '#types/upi';
import UpiTransactionService from '#services/upi_transaction_service';
import UpiTransactionRewardService from '#services/upi_transaction_reward_service';
import FirebaseNotificationService from '#services/firebase_notification_service';
import AnalyticsNotificationService from '#services/analytics_notifcation_service';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

export class UpiWebhookHandler implements KafkaTopicHandler {
  private readonly logger = new Logger({ code: MonitoringCode.NOVIO_UPI_WEBHOOK_CONSUMER, name: 'UpiWebhookHandler' });

  public readonly topic = KafkaTopic.UPI.NOVIO_UPI_WEBHOOK_LOGS;

  public async errorHandler(error: string, payload: UpiWebhookParamsType): Promise<void> {
    await UpiWebhookLog.validateUpdate(payload.id, {
      error: true,
      errorAt: DateTime.local().toUTC(),
      errorDetails: error,
    });
  }

  public async process(payload: UpiWebhookParamsType): Promise<boolean> {
    try {
      const upiWebhookLog = await UpiWebhookLog.findOne({ id: payload.id });
      if (!upiWebhookLog) {
        return false;
      }

      if (
        !upiWebhookLog?.responseEncrypted ||
        CommonHelper.isEmptyObject(upiWebhookLog.responseEncrypted) ||
        !upiWebhookLog?.responseEncrypted?.data
      ) {
        throw new Error('Encrypted response data not found in UpiWebhookLog');
      }

      const response = this.decryptAES<UpiWebhookPayloadType>(upiWebhookLog.responseEncrypted.data);
      const partnerCustId = response.partnerCustId;

      if (!partnerCustId) {
        throw new Error('partnerCustId not found in decrypted response');
      }
      const customerDetails = await this.getCustomerDetails(partnerCustId);
      if (!customerDetails) {
        throw new Error(`Customer details not found for partnerCustId: ${partnerCustId}`);
      }

      const upiTransaction = await UpiTransactionService.storeFromWebhookLog({
        upiWebhookLogId: upiWebhookLog.id,
        transactionId: upiWebhookLog.transactionId,
        response,
        urlType: upiWebhookLog.urlType,
        novioCode: customerDetails.novioCode,
      });

      await Promise.all([
        UpiTransactionRewardService.assignReward(upiTransaction),
        FirebaseNotificationService.sendNotification(upiTransaction),
        AnalyticsNotificationService.sendNotification(upiTransaction),
        UpiTransactionService.storeUpiAccountVpa(upiTransaction),
      ]);

      await UpiWebhookLog.validateUpdate(payload.id, {
        processed: true,
        processedAt: DateTime.local().toUTC(),
        isTransactionProcessed: true,
        response,
      });
      this.logger.info(`Successfully processed webhook`, {
        status: 'success',
        transactionId: upiWebhookLog.transactionId,
        payload,
      });
    } catch (error) {
      this.logger.error(`Failed to process message on ${this.topic}:`, { error, status: 'error', payload });
      const errorMessage = (error as Error)?.message || CommonHelper.collectionToString(error);
      await this.errorHandler(errorMessage, payload);
      return false;
    }

    return true;
  }

  public async getCustomerDetails(partnerCustId: string): Promise<UpiCustomerDetail> {
    const customerDetails = await UpiCustomerDetail.findOne({ novioCode: partnerCustId });
    if (!customerDetails) {
      throw new Error(`Customer details not found for partnerCustId: ${partnerCustId}`);
    }
    return customerDetails;
  }

  public decryptAES<T>(encryptedData: string): T {
    const key = this.decryptionKey;
    const skey = Buffer.from(key, 'base64');
    const decodedEncryptedData = Buffer.from(encryptedData, 'base64');

    const iv = decodedEncryptedData.subarray(0, 16);
    const authTag = decodedEncryptedData.subarray(-16);
    const encryptedBuffer = decodedEncryptedData.subarray(16, -16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', skey, iv);
    decipher.setAuthTag(authTag);
    const decryptedData = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);

    return JSON.parse(decryptedData.toString('utf8'));
  }

  private get decryptionKey(): string {
    return env.get('OLIVE_AES_KEY');
  }
}
