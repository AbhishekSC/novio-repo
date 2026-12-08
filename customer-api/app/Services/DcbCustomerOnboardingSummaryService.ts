import Database from '@ioc:Adonis/Lucid/Database';
import DcbTimeline from 'App/Models/DcbTimeline';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import {
  DcbSpenseEventNameEnum,
  DcbSpenseWebhookEventDataTypeEnum,
  DcbSpenseWebhookEventStatusEnum,
  DcbSpenseWebhookTransactionEventEnum,
} from 'Contracts/enums/DcbSpense';
import {
  DcbSpenseDecryptedDataType,
  DcbSpenseDecryptedDataType26,
  DcbSpenseDecryptedDropoffEventDataType,
} from 'Contracts/types/DcbSpense';
import { DateTime } from 'luxon';
import { CreditCardJourneyTypeEnum, CustomerOnboardingVkycStatusEnum } from 'Contracts/enums/Customer';
import Customer from 'App/Models/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

class DcbCustomerOnboardingSummaryService {
  public async storeOrUpdateOnboardingSummary(customerId: number, payload: DcbSpenseDecryptedDataType): Promise<void> {
    const latestEventData = payload.event as DcbSpenseDecryptedDropoffEventDataType;
    let payloadData: Partial<DcbCustomerOnboardingSummary> = {
      latestEventName: latestEventData?.name,
      latestEventCode: latestEventData?.data?.code,
      latestEventType: latestEventData?.data?.type,
      latestEventStatus: latestEventData?.data?.status,
      latestEventMessage: latestEventData?.data?.message,
      latestErrorReason: latestEventData?.data?.reason,
      latestErrorDescription: latestEventData?.data?.description,
      latestWebhookDate: latestEventData.created_at
        ? DateTime.fromISO(latestEventData.created_at).isValid
          ? DateTime.fromISO(latestEventData.created_at).setZone('Asia/Kolkata')
          : DateTime.fromJSDate(new Date(latestEventData.created_at)).setZone('Asia/Kolkata')
        : DateTime.now(),
    };

    const dcbCustomerOnboardingSummary = await DcbCustomerOnboardingSummary.findOneBy({ customerId });
    const eventName = latestEventData?.name as string;
    const currentDate = DateTime.now();

    if (
      latestEventData?.name === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS &&
      latestEventData?.data?.status === DcbSpenseWebhookEventStatusEnum.FAILURE &&
      latestEventData?.data?.message?.toLowerCase()?.includes('account creation cannot proceed')
    ) {
      payloadData.isPermanentRejected = true;
      const customer = await Customer.find(customerId);
      await Customer.validateUpdate(customerId, {
        creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
        showDcb: false,
        showSbm: true,
        ...(customer?.sbmVersion ? {} : { sbmVersion: SbmVersionEnum.SMT }),
      });
    }

    if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED) {
      if (latestEventData?.data?.status === DcbSpenseWebhookEventStatusEnum.SUCCESS) {
        if (!dcbCustomerOnboardingSummary?.firstFdPaymentDate) {
          payloadData.firstFdPaymentDate = currentDate;
        }
        payloadData.lastFdPaymentDate = currentDate;
      }
    } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR) {
      if (
        latestEventData?.data?.code === 'BANK_ONBOARDING_AADHAAR_CONFIRMATION_SUCCESS' &&
        latestEventData?.data?.type === 'success'
      ) {
        if (!dcbCustomerOnboardingSummary?.firstAadhaarDate) {
          payloadData.firstAadhaarDate = currentDate;
        }
        payloadData.lastAadhaarDate = currentDate;
      }
    } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SETUP) {
      if (latestEventData?.data?.type === 'success') {
        payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.IN_PROGRESS;
      }
    } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS) {
      payloadData.vkycAttempts = (dcbCustomerOnboardingSummary?.vkycAttempts || 0) + 1;
      if (!dcbCustomerOnboardingSummary?.vkycFirstAttemptDate) {
        payloadData.vkycFirstAttemptDate = currentDate;
      }
      payloadData.vkycLastAttemptDate = currentDate;
      const vkycEventData = payload.event as DcbSpenseDecryptedDataType26;
      const transactionEvents = vkycEventData?.data?.info?.transaction_events?.data || [];
      const agentNotFoundInCurrentEvent = transactionEvents.filter((event) => event.event === 'AGENT_NOT_FOUND').length;

      if (agentNotFoundInCurrentEvent > 0) {
        payloadData.agentNotFoundCount =
          (dcbCustomerOnboardingSummary?.agentNotFoundCount || 0) + agentNotFoundInCurrentEvent;
      }
      const latestTransactionEvent = transactionEvents?.[transactionEvents.length - 1];

      if (
        latestEventData?.data?.type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS &&
        latestEventData?.data?.status &&
        [DcbSpenseWebhookEventStatusEnum.SUCCESS, DcbSpenseWebhookEventStatusEnum.AGENT_SUCCESS].includes(
          latestEventData?.data?.status,
        )
      ) {
        if (
          latestTransactionEvent &&
          ![
            DcbSpenseWebhookTransactionEventEnum.CUSTOMER_ARRIVED,
            DcbSpenseWebhookTransactionEventEnum.CALL_INITIATED,
            DcbSpenseWebhookTransactionEventEnum.CUSTOMER_CONNECTED,
            DcbSpenseWebhookTransactionEventEnum.CALL_COMPLETED,
            DcbSpenseWebhookTransactionEventEnum.AGENT_DECISION,
            DcbSpenseWebhookTransactionEventEnum.AUDITOR_ASSIGNED,
          ].includes(latestTransactionEvent.event as DcbSpenseWebhookTransactionEventEnum)
        ) {
          payloadData.vkycCompletionDate = currentDate;
          payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
          payloadData.refundDate = null;
          payloadData.refundInitiated = false;
        }
      } else {
        if (latestEventData?.data?.status === DcbSpenseWebhookEventStatusEnum.FAILURE) {
          payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.FAILURE;
          payloadData.vkycIssueCount = (dcbCustomerOnboardingSummary?.vkycIssueCount || 0) + 1;
          payloadData.vkycIssueReason = latestTransactionEvent?.data?.reason || '';
        }
      }
    } else if (eventName === 'BANKING_ONBOARDING_VKYC_ISSUE') {
      payloadData.vkycIssueCount = (dcbCustomerOnboardingSummary?.vkycIssueCount || 0) + 1;
      payloadData.vkycIssueReason = latestEventData?.data?.reason;
      payloadData.vkycIssueMessage = latestEventData?.data?.message;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REJECTED;
    } else if (
      eventName === 'BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON' ||
      eventName === 'BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON' ||
      eventName === 'BANKING_ONBOARDING_VKYC_REVIEWER_REJECTION_REASON'
    ) {
      payloadData.vkycRejectCount = (dcbCustomerOnboardingSummary?.vkycRejectCount || 0) + 1;
      payloadData.vkycRejectReason = latestEventData?.data?.reason;
      if (!dcbCustomerOnboardingSummary?.vkycFirstRejectionDate) {
        payloadData.vkycFirstRejectionDate = currentDate;
      }
      payloadData.vkycLastRejectionDate = currentDate;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REJECTED;
    } else if (eventName === DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED) {
      payloadData.isVkycSkipped = true;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
      payloadData.refundDate = null;
      payloadData.refundInitiated = false;
    } else if (eventName === 'BANKING_ONBOARDING_CBS_BLOCK_PAYMENT_REFUND') {
      payloadData.refundInitiated = true;
    } else if (eventName === 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS') {
      payloadData.refundInitiated = true;
      if (latestEventData?.data?.status === DcbSpenseWebhookEventStatusEnum.SUCCESS) {
        payloadData.refundDate = currentDate;
        payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REFUNDED;
      }
    }
    if (!payloadData.vkycStatus) {
      payloadData.vkycStatus = dcbCustomerOnboardingSummary?.vkycStatus || CustomerOnboardingVkycStatusEnum.IN_PROGRESS;
    }
    if (
      [
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_FD_CREATE,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE,
        DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE,
      ].includes(latestEventData.name as DcbSpenseEventNameEnum)
    ) {
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
      payloadData.vkycCompletionDate = dcbCustomerOnboardingSummary?.vkycCompletionDate || currentDate;
      payloadData.refundDate = null;
      payloadData.refundInitiated = false;
    }

    if (!dcbCustomerOnboardingSummary) {
      const journeyData = await this.getJourneyStartDate(customerId);
      if (journeyData?.journeyStartDate) {
        payloadData = Object.assign(payloadData, { journeyStartDate: journeyData.journeyStartDate });
      }
      await DcbCustomerOnboardingSummary.validateCreate({
        customerId,
        ...payloadData,
      });
    } else {
      await DcbCustomerOnboardingSummary.validateUpdate(dcbCustomerOnboardingSummary.id, payloadData);
    }
  }

  public async syncOnboardingSummaryFromTimeline(customerId: number): Promise<void> {
    let dcbCustomerOnboardingSummary = await DcbCustomerOnboardingSummary.findOneBy({ customerId });
    if (!dcbCustomerOnboardingSummary) {
      dcbCustomerOnboardingSummary = await DcbCustomerOnboardingSummary.validateCreate({
        customerId,
      });
    }

    const [
      journeyData,
      latestEventData,
      fdPaymentData,
      aadhaarData,
      vkycAttemptData,
      agentNotFoundData,
      vkycCompletionData,
      vkycIssueData,
      vkycRejectionData,
      vkycSkippedData,
      refundData,
    ] = await Promise.all([
      this.getJourneyStartDate(customerId),
      this.getLatestEventData(customerId),
      this.getFdPaymentDates(customerId),
      this.getAadhaarDates(customerId),
      this.getVkycAttemptData(customerId),
      this.getAgentNotFoundCount(customerId),
      this.getVkycCompletionDate(customerId),
      this.getVkycIssueData(customerId),
      this.getVkycRejectionData(customerId),
      this.getVkycSkippedStatus(customerId),
      this.getRefundData(customerId),
    ]);

    let payload = {
      latestEventName: latestEventData?.eventName,
      latestEventCode: latestEventData?.eventCode,
      latestEventType: latestEventData?.eventType,
      latestEventStatus: latestEventData?.eventStatus,
      latestEventMessage: latestEventData?.eventMessage,
      latestErrorReason: latestEventData?.errorReason,
      latestErrorDescription: latestEventData?.errorDescription,
      firstFdPaymentDate: fdPaymentData?.firstDate,
      lastFdPaymentDate: fdPaymentData?.lastDate,
      firstAadhaarDate: aadhaarData?.firstDate,
      lastAadhaarDate: aadhaarData?.lastDate,
      vkycAttempts: vkycAttemptData?.attempts || 0,
      vkycFirstAttemptDate: vkycAttemptData?.firstDate,
      vkycLastAttemptDate: vkycAttemptData?.lastDate,
      agentNotFoundCount: agentNotFoundData?.count || 0,
      vkycCompletionDate: vkycCompletionData?.completionDate,
      vkycIssueCount: vkycIssueData?.count || 0,
      vkycIssueReason: vkycIssueData?.reason,
      vkycIssueMessage: vkycIssueData?.message,
      vkycRejectCount: vkycRejectionData?.count || 0,
      vkycRejectReason: vkycRejectionData?.reason,
      vkycFirstRejectionDate: vkycRejectionData?.firstDate,
      vkycLastRejectionDate: vkycRejectionData?.lastDate,
      isVkycSkipped: vkycSkippedData?.isSkipped || false,
      refundInitiated: refundData?.initiated || false,
    };
    if (journeyData?.journeyStartDate) {
      payload = Object.assign(payload, { journeyStartDate: journeyData.journeyStartDate });
    }
    if (latestEventData?.webhookDate) {
      payload = Object.assign(payload, { latestWebhookDate: latestEventData.webhookDate });
    }
    if (refundData?.refundDate) {
      payload = Object.assign(payload, { refundDate: refundData.refundDate });
    }

    await DcbCustomerOnboardingSummary.validateUpdate(dcbCustomerOnboardingSummary.id, payload);
  }

  private async getJourneyStartDate(customerId: number): Promise<{ journeyStartDate: DateTime } | null> {
    const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId });
    return dcbCustomerDetail ? { journeyStartDate: dcbCustomerDetail.createdAt } : null;
  }

  private async getLatestEventData(customerId: number): Promise<{
    eventName: string;
    eventCode?: string;
    eventType?: string;
    eventStatus?: string;
    eventMessage?: string;
    errorReason?: string;
    errorDescription?: string;
    webhookDate: DateTime | null;
  } | null> {
    const customerSpenseTimeline = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .orderBy(DcbTimeline.columnName('createdAt'), 'desc')
      .first();

    if (!customerSpenseTimeline) {
      return null;
    }

    const eventData = (customerSpenseTimeline.response?.event as DcbSpenseDecryptedDropoffEventDataType) || {};
    return {
      eventName: eventData.name,
      eventCode: eventData.data?.code,
      eventType: eventData.data?.type,
      eventStatus: eventData.data?.status,
      eventMessage: eventData.data?.message,
      errorReason: eventData?.data?.reason,
      errorDescription: eventData?.data?.description,
      webhookDate: eventData.created_at
        ? DateTime.fromISO(eventData.created_at).isValid
          ? DateTime.fromISO(eventData.created_at).setZone('Asia/Kolkata')
          : DateTime.fromJSDate(new Date(eventData.created_at)).setZone('Asia/Kolkata')
        : DateTime.now(),
    };
  }

  private async getFdPaymentDates(customerId: number): Promise<{ firstDate: DateTime; lastDate: DateTime } | null> {
    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED)
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          DcbSpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .select(Database.raw('MIN(created_at) as first_date'), Database.raw('MAX(created_at) as last_date'))
      .pojo<{ first_date: DateTime; last_date: DateTime }>()
      .first();

    return result?.first_date ? { firstDate: result.first_date, lastDate: result.last_date } : null;
  }

  private async getAadhaarDates(customerId: number): Promise<{ firstDate: DateTime; lastDate: DateTime } | null> {
    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR)
      .andWhereRaw(
        `${DcbTimeline.queryColumn(
          'response',
        )}->'event'->'data'->>'code' = 'BANK_ONBOARDING_AADHAAR_CONFIRMATION_SUCCESS'`,
      )
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .select(Database.raw('MIN(created_at) as first_date'), Database.raw('MAX(created_at) as last_date'))
      .pojo<{ first_date: DateTime; last_date: DateTime }>()
      .first();

    return result?.first_date ? { firstDate: result.first_date, lastDate: result.last_date } : null;
  }

  private async getVkycAttemptData(
    customerId: number,
  ): Promise<{ firstDate: DateTime; lastDate: DateTime; attempts: number } | null> {
    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          DcbSpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .select(Database.raw('MIN(created_at) as first_date'), Database.raw('MAX(created_at) as last_date'))
      .pojo<{ first_date: DateTime; last_date: DateTime }>()
      .first();

    const attempts = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .count('* as count')
      .pojo<{ count: number }>()
      .first();

    return result?.first_date
      ? { firstDate: result.first_date, lastDate: result.last_date, attempts: attempts?.count || 0 }
      : null;
  }

  private async getAgentNotFoundCount(customerId: number): Promise<{ count: number } | null> {
    const result = await DcbTimeline.findManyBy({
      customerId,
      eventName: DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS,
    });
    if (!result?.length) {
      return null;
    }
    const totalCount = result.reduce((count, record) => {
      const eventData = (record.response.event as DcbSpenseDecryptedDataType26) || {};
      const transactionEvents = eventData?.data?.info?.transaction_events;
      if (transactionEvents) {
        for (const event of transactionEvents.data || []) {
          if (event.event === 'AGENT_NOT_FOUND') {
            count += 1;
          }
        }
      }
      return count;
    }, 0);
    return { count: totalCount };
  }

  private async getVkycCompletionDate(customerId: number): Promise<{ completionDate: DateTime } | null> {
    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .andWhereRaw(
        `${DcbTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          DcbSpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!result) {
      return null;
    }

    const transactionEventsData = (result.response.event as DcbSpenseDecryptedDataType26)?.data?.info
      ?.transaction_events?.data;
    const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
    if (
      ![
        DcbSpenseWebhookTransactionEventEnum.CUSTOMER_ARRIVED,
        DcbSpenseWebhookTransactionEventEnum.CALL_INITIATED,
        DcbSpenseWebhookTransactionEventEnum.CUSTOMER_CONNECTED,
        DcbSpenseWebhookTransactionEventEnum.CALL_COMPLETED,
        DcbSpenseWebhookTransactionEventEnum.AGENT_DECISION,
        DcbSpenseWebhookTransactionEventEnum.AUDITOR_ASSIGNED,
      ].includes(latestTransactionEvent?.event as DcbSpenseWebhookTransactionEventEnum)
    ) {
      return { completionDate: result.createdAt };
    }
    return null;
  }

  private async getVkycIssueData(
    customerId: number,
  ): Promise<{ count: number; reason?: string; message?: string } | null> {
    const countResult = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), 'BANKING_ONBOARDING_VKYC_ISSUE')
      .count('* as count')
      .pojo<{ count: number }>()
      .first();

    const latestResult = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), 'BANKING_ONBOARDING_VKYC_ISSUE')
      .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!latestResult) {
      return null;
    }
    return {
      count: countResult?.count || 0,
      reason: (latestResult.response?.event as DcbSpenseDecryptedDropoffEventDataType)?.data?.reason,
      message: (latestResult.response?.event as DcbSpenseDecryptedDropoffEventDataType)?.data?.message,
    };
  }

  private async getVkycRejectionData(
    customerId: number,
  ): Promise<{ count: number; reason?: string; firstDate?: DateTime; lastDate?: DateTime } | null> {
    const rejectionEvents = [
      'BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON',
      'BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON',
    ];

    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .whereIn(DcbTimeline.queryColumn('eventName'), rejectionEvents)
      .select(
        Database.raw('COUNT(*) as count'),
        Database.raw('MIN(created_at) as first_date'),
        Database.raw('MAX(created_at) as last_date'),
      )
      .pojo<{ count: number; first_date: DateTime; last_date: DateTime }>()
      .first();

    const latestResult = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .whereIn(DcbTimeline.queryColumn('eventName'), rejectionEvents)
      .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!latestResult) {
      return null;
    }

    return {
      count: result?.count || 0,
      reason: (latestResult.response?.event as DcbSpenseDecryptedDropoffEventDataType)?.data?.reason,
      firstDate: result?.first_date,
      lastDate: result?.last_date,
    };
  }

  private async getVkycSkippedStatus(customerId: number): Promise<{ isSkipped: boolean } | null> {
    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhere(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED)
      .first();

    return { isSkipped: !!result };
  }

  private async getRefundData(customerId: number): Promise<{ initiated: boolean; refundDate: DateTime | null }> {
    const refundEvents = ['BANKING_ONBOARDING_CBS_BLOCK_PAYMENT_REFUND', 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS'];

    const result = await DcbTimeline.query()
      .where(DcbTimeline.columnName('customerId'), customerId)
      .andWhereIn(DcbTimeline.queryColumn('eventName'), refundEvents)
      .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!result) {
      return { initiated: false, refundDate: null };
    }

    const refunded =
      result.eventName === 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS' &&
      (result.response?.event as DcbSpenseDecryptedDropoffEventDataType)?.data?.status ===
        DcbSpenseWebhookEventStatusEnum.SUCCESS
        ? true
        : false;

    return { initiated: true, refundDate: refunded ? result.createdAt : null };
  }
}

export default new DcbCustomerOnboardingSummaryService();
