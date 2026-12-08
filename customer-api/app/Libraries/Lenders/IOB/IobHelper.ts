import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { IobApiStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import CreditCardLeadService from 'App/Services/CreditCardLeadService';
import IobCustomerTimeline from 'App/Models/IobCustomerTimeline';
import IobCustomerDetail, { IobCustomerDetailMetaType } from 'App/Models/IobCustomerDetail';
import { IobCustomerDetailsNovioMetaType } from 'App/Models/IobCustomerDetailsNovio';
import { CountType } from 'Contracts/types/Core';
import _ from 'lodash';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import CleverTapQueue, { CleverTapQueueOptions } from 'App/Queues/CleverTapQueue';
import MixPanelQueue, { MixPanelQueueOptions } from 'App/Queues/MixPanelQueue';
import AppsFlyerQueue, { AppsFlyerQueueOptions } from 'App/Queues/AppsFlyerQueue';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import Customer from 'App/Models/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

interface EmitApiEventParams {
  clevertapEventName?: CleverTapEventEnum;
  mixpanelEventName?: MixPanelEventsEnum;
  appsFlyEventName?: AppsFlyerEventEnum;
  eventData: Record<string, unknown>;
}

type IobLeadTrackingMetaType = {
  leadDate: string;
  advisorCode: string;
  assignedAdvisor: string;
  organizationCode: string;
  organizationName: string;
  currentRelationshipManagerName: string;
  regionalSalesManagerName: string;
  channelName: string;
  submitDate: string;
};

class IobHelper {
  /**
   * @param iobCustomerDetail - The IOB customer detail instance
   * @param updateData - Partial data to update on IobCustomerDetail
   * @param params - Object containing status, optional subStatus, and optional additionalLeadData
   * @param params.status - The IOB status
   * @param params.subStatus - Optional IOB sub-status
   * @param params.additionalLeadData - Optional additional fields to merge into lead update
   */
  public static async updateWithTimeline(
    iobCustomerDetail: IobCustomerDetail,
    updateData: Partial<IobCustomerDetail>,
    {
      status,
      subStatus,
      additionalLeadData,
    }: {
      status: IobStatusEnum;
      subStatus?: IobSubStatusEnum | null;
      additionalLeadData?: Record<string, unknown>;
    },
  ): Promise<void> {
    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      ...updateData,
      status,
      subStatus,
    });

    await IobCustomerTimeline.validateCreate({
      customerId: iobCustomerDetail.customerId,
      iobCustomerDetailId: iobCustomerDetail.id,
      status,
      subStatus,
    });

    if (status === IobStatusEnum.APPLICATION_REJECTED) {
      const customer = await Customer.find(iobCustomerDetail.customerId);
      if (!customer?.sbmVersion) {
        await Customer.validateUpdate(iobCustomerDetail.customerId, {
          sbmVersion: SbmVersionEnum.SMT,
        });
      }
    }

    if (iobCustomerDetail.credilioLeadId) {
      await CreditCardLeadService.updateIobApplicationStatus(
        iobCustomerDetail.customerId,
        iobCustomerDetail.credilioLeadId,
        {
          current: status,
          subStatus,
          ...additionalLeadData,
        },
      );
    }
  }

  public static emitApiEvent(params: EmitApiEventParams): void {
    const { clevertapEventName, mixpanelEventName, appsFlyEventName, eventData } = params;

    if (clevertapEventName) {
      Event.emit('clevertap:iob_api_event', {
        step: CleverTapEventEnum.IOB_API,
        eventName: clevertapEventName,
        journeyType: SpenseJourneyTypeEnum.APP,
        ...eventData,
      });
    }

    if (mixpanelEventName) {
      Event.emit('mixpanel:iob_api_event', {
        step: MixPanelEventsEnum.IOB_API,
        eventName: mixpanelEventName,
        ...eventData,
      });
    }

    if (appsFlyEventName) {
      Event.emit('appsflyer:iob_api_event', {
        step: AppsFlyerEventEnum.IOB_API,
        eventName: appsFlyEventName,
        ...eventData,
      });
    }
  }

  public static async sendApiEvent(params: EmitApiEventParams): Promise<void> {
    const { clevertapEventName, mixpanelEventName, appsFlyEventName, eventData } = params;

    if (clevertapEventName) {
      await CleverTapQueue.send({
        step: CleverTapEventEnum.IOB_API,
        eventName: clevertapEventName,
        journeyType: SpenseJourneyTypeEnum.APP,
        ...eventData,
      } as CleverTapQueueOptions);
    }

    if (mixpanelEventName) {
      await MixPanelQueue.send({
        step: MixPanelEventsEnum.IOB_API,
        eventName: mixpanelEventName,
        ...eventData,
      } as MixPanelQueueOptions);
    }

    if (appsFlyEventName) {
      await AppsFlyerQueue.send({
        step: AppsFlyerEventEnum.IOB_API,
        eventName: appsFlyEventName,
        ...eventData,
      } as AppsFlyerQueueOptions);
    }
  }

  public static async storeErrorLog({
    customerId,
    iobCustomerDetailId,
    step,
    request,
    error,
  }: {
    customerId: number;
    iobCustomerDetailId: number;
    step: IobApiStepEnum;
    request: Record<string, unknown>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || String(error);

    await IobRequestResponseLog.validateCreate({
      iobCustomerDetailId,
      customerId,
      step,
      request,
      errorDetails: message,
    });
  }

  public static async getRetryCount(iobCustomerDetailId: number, step: IobApiStepEnum): Promise<number> {
    const [{ count }] = await IobRequestResponseLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ iobCustomerDetailId, step });

    if (count === 0) {
      return 0;
    }

    return count - 1;
  }

  public static buildNovioMeta(
    meta: (Partial<IobCustomerDetailMetaType> & Partial<IobLeadTrackingMetaType>) | null,
  ): Partial<IobCustomerDetailsNovioMetaType> {
    return {
      customerPrecheckInitiatedAt: meta?.customerPrecheckInitiatedAt,
      customerPrecheckCompletedAt: meta?.customerPrecheckCompletedAt,
      ntbVerificationInitiatedAt: meta?.ntbVerificationInitiatedAt,
      ntbVerificationCompletedAt: meta?.ntbVerificationCompletedAt,
      dedupeCustomerId: meta?.dedupeCustomerId,
      customerType: meta?.customerType,
      userId: meta?.userId,
      hasExistingFdInBank: meta?.hasExistingFdInBank,
      transactionId: meta?.transactionId,
      bankVerificationTimestamp: meta?.bankVerificationTimestamp,
      vkycInitiatedAt: meta?.vkycInitiatedAt,
      vkycLinkGeneratedAt: meta?.vkycLinkGeneratedAt,
      vkycApprovedAt: meta?.vkycApprovedAt,
      vkycReferenceNo: meta?.vkycReferenceNo,
      vkycToken: meta?.vkycToken,
      vkycUrl: meta?.vkycUrl,
      cifCustomerId: meta?.cifCustomerId,
      isgCardCreationAccountNo: meta?.isgCardCreationAccountNo,
      maskedCardNumber: meta?.maskedCardNumber,
      lastFdPaymentSuccessAt: meta?.lastFdPaymentSuccessAt,
      fdRetrycount: meta?.fdRetrycount,
      pennyDropMerchantTxnDate: meta?.pennyDropMerchantTxnDate,
      aadhaarSuccessAt: meta?.aadhaarSuccessAt,
      applicationReferenceNo: meta?.applicationReferenceNo,
      panValidationError: meta?.panValidationError,
      advisorCode: meta?.advisorCode,
      leadDate: meta?.leadDate,
      assignedAdvisor: meta?.assignedAdvisor,
      organizationCode: meta?.organizationCode,
      organizationName: meta?.organizationName,
      currentRelationshipManagerName: meta?.currentRelationshipManagerName,
      regionalSalesManagerName: meta?.regionalSalesManagerName,
      channelName: meta?.channelName,
      submitDate: meta?.submitDate,
      leadAttributions: meta?.leadAttributions,
      initialFdAmount: meta?.initialFdAmount,
    };
  }
}

export default IobHelper;
