import Env from '@ioc:Adonis/Core/Env';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobVkycWebhookLog from 'App/Models/IobVkycWebhookLog';
import Utils from 'App/Utils/Utils';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import crypto from 'crypto';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import IobService from 'App/Libraries/Lenders/IOB/CoreBanking/index';
import ISGService from 'App/Libraries/Lenders/IOB/ISG/index';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import IobCustomerService from 'App/Services/IobCustomerService';
import Customer from 'App/Models/Customer';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import { RazorpayOrderStatusEnum } from 'Contracts/enums/Razorpay';

type PayloadType = { iobVkycWebhookLogId: number };

export type IobVkycWebhookPayloadType = {
  encryptedWebhookPayload: Record<string, unknown>;
};

export type IobVkycDecryptedDataType = {
  accountReferenceNo: string;
  dmsNodeId: string;
  status: string;
  negativeScreening: string;
  riskProfile: string;
  kycVerificationDate: string;
  kycVerificationName: string;
  kycVerificationBranch: string;
  kycVerificationEmployeeCode: string;
  kycVerificationDesignation: string;
  makerId: string;
  checkerId: string;
};

class IobVkycWebhookQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError(
    {
      iobVkycWebhookLogId,
      customerId,
      iobCustomerDetailId,
    }: PayloadType & { customerId?: number; iobCustomerDetailId?: number },
    error: string,
  ): Promise<void> {
    await IobVkycWebhookLog.validateUpdate(iobVkycWebhookLogId, {
      error: true,
      errorDetails: error,
      customerId,
      iobCustomerDetailId,
    });
  }

  public async send(payload: IobVkycWebhookPayloadType): Promise<void> {
    const webhookLog = await IobVkycWebhookLog.validateCreate({
      encryptedWebhookPayload: payload.encryptedWebhookPayload,
    });

    try {
      await this.add({ iobVkycWebhookLogId: webhookLog.id });
    } catch (error) {
      await this.storeError(
        { iobVkycWebhookLogId: webhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ iobVkycWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ iobVkycWebhookLogId });
    } catch (error) {
      await this.storeError(
        { iobVkycWebhookLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ iobVkycWebhookLogId }: PayloadType): Promise<boolean> {
    const webhookLog = await IobVkycWebhookLog.find(iobVkycWebhookLogId);

    if (!webhookLog) {
      return false;
    }

    if (webhookLog.processed) {
      return true;
    }

    let customerId: number | undefined;
    let iobCustomerDetailId: number | undefined;

    try {
      const { encryptedWebhookPayload } = webhookLog;

      let decryptedData: IobVkycDecryptedDataType | undefined;
      let errorDetails: string | undefined;

      try {
        const encryptedString = (encryptedWebhookPayload as Record<string, string>).encryptedContent;

        const decryptedString = this.decryptData(encryptedString);

        decryptedData = JSON.parse(decryptedString) as IobVkycDecryptedDataType;

        MonitoringService.logMetric({
          code: MonitoringCode.IOB_VKYC_WEBHOOK,
          status: 'success',
          payload: decryptedData,
        });

        const iobCustomerDetail = await IobCustomerDetail.query()
          .whereRaw(`${IobCustomerDetail.queryColumn('meta')}->>'applicationReferenceNo' = ?`, [
            decryptedData.accountReferenceNo,
          ])
          .first();

        if (!iobCustomerDetail) {
          throw new Error(`IOB Customer Detail not found for accountReferenceNo: ${decryptedData.accountReferenceNo}`);
        }

        const customer = await Customer.findBy('id', iobCustomerDetail.customerId);
        if (!customer) {
          throw new Error(`Customer not found for customerId: ${iobCustomerDetail.customerId}`);
        }

        customerId = iobCustomerDetail.customerId;
        iobCustomerDetailId = iobCustomerDetail.id;

        if (
          [
            IobStatusEnum.APPLICATION_REJECTED,
            IobStatusEnum.CARD_ISSUED,
            IobStatusEnum.FD_TIMELINE_EXPIRED,
            IobStatusEnum.TIMELINE_EXCEEDED,
          ].includes(iobCustomerDetail.status as IobStatusEnum)
        ) {
          throw new Error('Can not process VKYC webhook for leads in this status: ' + iobCustomerDetail.status);
        }

        if (!iobCustomerDetail?.meta?.fdPaymentSuccessAt) {
          throw new Error('No payment found');
        }

        if (decryptedData.status && decryptedData.status.toLowerCase() === 'y') {
          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {
              meta: Object.assign(iobCustomerDetail.meta || {}, { vkycApprovedAt: DateTime.now() }),
            },
            {
              status: IobStatusEnum.APPLICATION_SUBMITTED,
              subStatus: IobSubStatusEnum.APPLICATION_DECISION_PENDING,
            },
          );
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            meta: IobHelper.buildNovioMeta(
              Object.assign(iobCustomerDetail.meta || {}, { vkycApprovedAt: DateTime.now() }),
            ),
          });

          await IobHelper.sendApiEvent({
            clevertapEventName: CleverTapEventEnum.CT_VKYC_SUCCESS,
            mixpanelEventName: MixPanelEventsEnum.MP_VKYC_SUCCESS,
            eventData: {
              customerId: iobCustomerDetail.customerId,
              cardName: iobCustomerDetail.cardName,
              screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
            },
          });

          await IobHelper.sendApiEvent({
            clevertapEventName: CleverTapEventEnum.VKYC_STATUS,
            mixpanelEventName: MixPanelEventsEnum.VKYC_STATUS,
            appsFlyEventName: AppsFlyerEventEnum.VKYC_STATUS,
            eventData: {
              customerId: iobCustomerDetail.customerId,
              cardName: iobCustomerDetail.cardName,
              screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
              vkycStatus: 'vkyc approved',
            },
          });

          const latestOrder = await IobRazorpayOrder.query()
            .where('iobCustomerDetailId', iobCustomerDetail.id)
            .orderBy('id', 'desc')
            .first();

          if (latestOrder?.orderStatus !== RazorpayOrderStatusEnum.PAID) {
            throw new Error('Payment is not completed');
          }

          if (latestOrder?.refundStatus) {
            throw new Error('Payment is refunded');
          }

          await IobService.handleCreateCif(iobCustomerDetail);
          await IobService.handleDepositAccountOpening(iobCustomerDetail);
          await IobService.handleLienMark(iobCustomerDetail);
          await ISGService.setupCard(iobCustomerDetail, customer);
        } else if (decryptedData.status && decryptedData.status.toLowerCase() === 'n') {
          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {
              rejectedDate: DateTime.now(),
            },
            {
              status: IobStatusEnum.APPLICATION_REJECTED,
              subStatus: IobSubStatusEnum.VKYC_REJECT,
            },
          );

          try {
            await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { rejectedDate: DateTime.now() });
          } catch (error) {
            MonitoringService.logMetric({
              code: MonitoringCode.IOB_NOVIO_SYNC_VKYC_WEBHOOK_REJECT,
              status: 'error',
              error: { message: error instanceof Error ? error.message : String(error) },
              attributes: { customerId: iobCustomerDetail.customerId },
            });
          }

          await IobCustomerService.initiateRefund(iobCustomerDetail);

          const eventData = {
            customerId: iobCustomerDetail.customerId,
            apiStatus: decryptedData?.status.toLowerCase() === 'y' ? 'success' : 'failure',
            screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
          };

          IobHelper.emitApiEvent({
            clevertapEventName: CleverTapEventEnum.IOB_VKYC_STATUS_API,
            mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_STATUS_API,
            eventData,
          });

          await IobHelper.sendApiEvent({
            clevertapEventName: CleverTapEventEnum.VKYC_STATUS,
            mixpanelEventName: MixPanelEventsEnum.VKYC_STATUS,
            appsFlyEventName: AppsFlyerEventEnum.VKYC_STATUS,
            eventData: {
              customerId: iobCustomerDetail.customerId,
              cardName: iobCustomerDetail.cardName,
              screenName: CustomerScreenEnum.IOB_REJECTION_SCREEN,
              vkycStatus: 'vkyc rejected',
            },
          });
        }
      } catch (error) {
        errorDetails = Utils.collectionToString(error);
      }

      await IobVkycWebhookLog.validateUpdate(webhookLog.id, {
        decryptedData,
        error: !!errorDetails,
        customerId,
        iobCustomerDetailId,
        errorDetails,
        processed: true,
        processedAt: DateTime.local(),
      });

      return true;
    } catch (error) {
      const errorMessage = Utils.collectionToString(error.messages || error.message || error);
      await this.storeError({ iobVkycWebhookLogId, customerId, iobCustomerDetailId }, errorMessage);
      return false;
    }
  }

  private decryptData(encryptedData: string): string {
    const passphrase = this.getPassphrase();

    const PBKDF2_ITERATIONS = 15000;
    const KEY_LENGTH = 32;

    try {
      // Format: salt:nonce:ciphertext:gcmTag
      const parts = encryptedData.split(':');

      if (parts.length !== 4) {
        throw new Error('Invalid encrypted data format. Expected salt:nonce:ciphertext:gcmTag');
      }

      const salt = Buffer.from(parts[0], 'base64');
      const nonce = Buffer.from(parts[1], 'base64');
      const ciphertext = Buffer.from(parts[2], 'base64');
      const gcmTag = Buffer.from(parts[3], 'base64');

      const key = crypto.pbkdf2Sync(Buffer.from(passphrase), salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);

      decipher.setAuthTag(gcmTag);

      const decryptedBuffer = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

      return decryptedBuffer.toString('utf8');
    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private getPassphrase(): string {
    return Env.get('IOB_VKYC_WEBHOOK_PASSPHRASE');
  }
}

export default new IobVkycWebhookQueue();
