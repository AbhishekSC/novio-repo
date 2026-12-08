import IobService from 'App/Libraries/Lenders/IOB/CoreBanking/index';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobQueueLog from 'App/Models/IobQueueLog';
import Utils from 'App/Utils/Utils';
import { CustomerTypeEnum, IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import IobVCIPService from 'App/Libraries/Lenders/IOB/VCIP/index';
import ISGService from 'App/Libraries/Lenders/IOB/ISG/index';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import RazorPayService from 'App/Libraries/RazorPay/index';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import { RazorpayOrderStatusEnum } from 'Contracts/enums/Razorpay';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import IobCustomerService from 'App/Services/IobCustomerService';

export type IobQueueOptions = {
  customerId: number;
  iobCustomerDetailId: number;
  step: IobQueueLogStepEnum;
  params?: Partial<{
    iobRazorpayOrderId: number;
    appVersion: string;
  }>;
};

export type IobQueuePayloadType = { iobQueueLogId: number };

class IobQueue extends BaseKafkaQueue<IobQueuePayloadType> {
  protected async storeError({ iobQueueLogId }: IobQueuePayloadType, error: string): Promise<void> {
    const iobQueueLog = await IobQueueLog.find(iobQueueLogId);
    if (!iobQueueLog) {
      return;
    }

    await IobQueueLog.validateUpdate(iobQueueLog.id, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: IobQueueOptions): Promise<void> {
    const iobQueueLog = await IobQueueLog.validateCreate(options);
    try {
      await this.add({ iobQueueLogId: iobQueueLog.id });
    } catch (error) {
      this.storeError(
        { iobQueueLogId: iobQueueLog.id },
        Utils.collectionToString(error.messages || error.message || String(error)),
      );
    }
  }

  public async process({ iobQueueLogId }: IobQueuePayloadType): Promise<boolean> {
    const iobQueueLog = await IobQueueLog.find(iobQueueLogId);
    if (!iobQueueLog) {
      return false;
    }

    if (iobQueueLog.processed) {
      return true;
    }

    let iobCustomerDetail: IobCustomerDetail | null = null;

    try {
      iobCustomerDetail = await IobCustomerDetail.find(iobQueueLog.iobCustomerDetailId);
      if (!iobCustomerDetail) {
        throw new Error('IOB Customer Detail not found');
      }

      const customer = await Customer.find(iobCustomerDetail.customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      switch (iobQueueLog.step) {
        case IobQueueLogStepEnum.CUSTOMER_PRECHECK:
          await IobService.handlePanValidation(iobCustomerDetail);

          await IobService.handleCbsDedupe(iobCustomerDetail);

          await iobCustomerDetail.refresh();

          if (iobCustomerDetail.customerType === CustomerTypeEnum.ETB) {
            const { isRejected } = await ISGService.checkDedupe(customer, iobCustomerDetail);
            if (!isRejected) {
              await IobService.handleInquireCif(iobCustomerDetail);
            }
          }

          await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
            meta: Object.assign(iobCustomerDetail.meta || {}, { customerPrecheckCompletedAt: DateTime.now() }),
          });
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            meta: IobHelper.buildNovioMeta(
              Object.assign(iobCustomerDetail.meta || {}, { customerPrecheckCompletedAt: DateTime.now() }),
            ),
          });

          break;
        case IobQueueLogStepEnum.NTB_PROFILE_CHECK:
          await IobService.handleAmlColendingCheck(iobCustomerDetail);
          await IobService.handleCheckNegativeList(iobCustomerDetail);
          await IobService.handleRiskProfile(iobCustomerDetail);

          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {
              meta: Object.assign(iobCustomerDetail.meta || {}, { ntbVerificationCompletedAt: DateTime.now() }),
            },
            {
              status: IobStatusEnum.VIDEO_KYC,
              subStatus: IobSubStatusEnum.DROPPED_AT_VKYC_SCREEN,
            },
          );
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            meta: IobHelper.buildNovioMeta(
              Object.assign(iobCustomerDetail.meta || {}, { ntbVerificationCompletedAt: DateTime.now() }),
            ),
          });

          await IobHelper.sendApiEvent({
            clevertapEventName: CleverTapEventEnum.NAME_ON_CARD_SUCCESS,
            mixpanelEventName: MixPanelEventsEnum.NAME_ON_CARD_SUCCESS,
            eventData: {
              customerId: iobCustomerDetail.customerId,
              cardName: iobCustomerDetail.cardName,
              screenName: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
            },
          });

          await IobHelper.sendApiEvent({
            clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_VKYC_SETUP,
            mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_VKYC_SETUP,
            eventData: {
              customerId: iobCustomerDetail.customerId,
              cardName: iobCustomerDetail.cardName,
              screenName: CustomerScreenEnum.IOB_NAME_ON_CARD_SCREEN,
            },
          });

          break;
        case IobQueueLogStepEnum.PROCESS_VKYC_STATUS:
          await IobVCIPService.handleVkycStatus(iobCustomerDetail);

          // Refresh to get updated status
          await iobCustomerDetail.refresh();

          const isVkycApproved =
            iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED &&
            iobCustomerDetail.subStatus === IobSubStatusEnum.APPLICATION_DECISION_PENDING;

          if (!isVkycApproved) {
            return true;
          }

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
          break;

        case IobQueueLogStepEnum.PROCESS_ETB_CUSTOMER:
          await IobService.handleDepositAccountOpening(iobCustomerDetail);
          await IobService.handleLienMark(iobCustomerDetail);
          await ISGService.setupCard(iobCustomerDetail, customer);
          break;

        case IobQueueLogStepEnum.CHECK_PAYMENT_STATUS:
          await RazorPayService.checkPaymentStatus(iobCustomerDetail);
          break;
        case IobQueueLogStepEnum.CHECK_REFUND_STATUS:
          await RazorPayService.fetchRefundStatus(iobCustomerDetail);
          break;
        case IobQueueLogStepEnum.HANDLE_FD_EXPIRY:
          await IobCustomerService.checkAndHandleFdPaymentExpiry(iobCustomerDetail);
          break;
        case IobQueueLogStepEnum.PROCESS_FD_REFUND:
          await IobCustomerService.processApplicationSubmittedFdRefund(iobCustomerDetail);
          break;
        case IobQueueLogStepEnum.EXPIRED_ORDER_STATUS:
          await RazorPayService.handleExpiredOrderStatus(iobCustomerDetail, iobQueueLog?.params?.iobRazorpayOrderId);
          break;
        default:
          throw new Error('Invalid queue step');
      }

      await IobQueueLog.validateUpdate(iobQueueLog.id, {
        processed: true,
      });

      return true;
    } catch (error) {
      if (iobCustomerDetail) {
        if (iobQueueLog.step === IobQueueLogStepEnum.CUSTOMER_PRECHECK) {
          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {},
            {
              status: IobStatusEnum.KYC_STAGE,
              subStatus: IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY,
            },
          );
        }

        if (
          iobQueueLog.step === IobQueueLogStepEnum.NTB_PROFILE_CHECK &&
          iobCustomerDetail.customerType === CustomerTypeEnum.NTB
        ) {
          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {},
            {
              status: IobStatusEnum.PERSONAL_DETAILS,
              subStatus: IobSubStatusEnum.NAME_ON_CARD_RETRY,
            },
          );
        }
      }

      await this.storeError(
        { iobQueueLogId },
        Utils.collectionToString(error.messages || error.message || String(error)),
      );
      return false;
    }
  }
}

export default new IobQueue();
