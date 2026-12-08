import Database from '@ioc:Adonis/Lucid/Database';
import Customer from 'App/Models/Customer';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';
import { CreditCardJourneyTypeEnum, CustomerOnboardingVkycStatusEnum } from 'Contracts/enums/Customer';
import {
  SpenseEventNamesEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookEventStatusEnum,
  SpenseWebhookTransactionEventEnum,
} from 'Contracts/enums/SbmSpense';
import {
  SpenseDecryptedDataType26,
  SpenseDecryptedDropoffEventDataType,
  SpenseDecryptedDataType,
} from 'Contracts/types/Spense';
import { DateTime } from 'luxon';

class SbmCustomerOnboardingSummaryService {
  public async storeOrUpdateOnboardingSummary(customerId: number, payload: SpenseDecryptedDataType): Promise<void> {
    const latestEventData = payload.event as SpenseDecryptedDropoffEventDataType;
    let payloadData: Partial<SbmCustomerOnboardingSummary> = {
      latestEventName: latestEventData?.name,
      latestEventCode: latestEventData?.data?.code,
      latestEventType: latestEventData?.data?.type,
      latestEventStatus: latestEventData?.data?.status,
      latestEventMessage: latestEventData?.data?.message,
      latestErrorReason: latestEventData?.data?.error_reason,
      latestErrorDescription: latestEventData?.data?.error_description,
      latestWebhookDate: latestEventData.created_at
        ? DateTime.fromISO(latestEventData.created_at).isValid
          ? DateTime.fromISO(latestEventData.created_at).setZone('Asia/Kolkata')
          : DateTime.fromJSDate(new Date(latestEventData.created_at)).setZone('Asia/Kolkata')
        : DateTime.now(),
    };

    const sbmCustomerOnboardingSummary = await SbmCustomerOnboardingSummary.findOneBy({ customerId });
    const eventName = latestEventData?.name as string;
    const currentDate = DateTime.now();

    if (
      latestEventData?.name === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS &&
      latestEventData?.data?.status === SpenseWebhookEventStatusEnum.FAILURE &&
      latestEventData?.data?.message?.toLowerCase()?.includes('account creation cannot proceed')
    ) {
      payloadData.isPermanentRejected = true;
      await Customer.validateUpdate(customerId, {
        creditCardJourneyType: CreditCardJourneyTypeEnum.DCB,
        showDcb: true,
        showSbm: false,
      });
    }

    if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED) {
      if (latestEventData?.data?.status === 'SUCCESS') {
        if (!sbmCustomerOnboardingSummary?.firstFdPaymentDate) {
          payloadData.firstFdPaymentDate = currentDate;
        }
        payloadData.lastFdPaymentDate = currentDate;
      }
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR) {
      if (
        latestEventData?.data?.code === 'BANK_ONBOARDING_AADHAAR_CONFIRMATION_SUCCESS' &&
        latestEventData?.data?.type === 'success'
      ) {
        if (!sbmCustomerOnboardingSummary?.firstAadhaarDate) {
          payloadData.firstAadhaarDate = currentDate;
        }
        payloadData.lastAadhaarDate = currentDate;
      }
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS) {
      payloadData.vkycAttempts = (sbmCustomerOnboardingSummary?.vkycAttempts || 0) + 1;
      if (!sbmCustomerOnboardingSummary?.vkycFirstAttemptDate) {
        payloadData.vkycFirstAttemptDate = currentDate;
      }
      payloadData.vkycLastAttemptDate = currentDate;
      const vkycEventData = payload.event as SpenseDecryptedDataType26;
      const transactionEvents = vkycEventData?.data?.info?.transaction_events?.data || [];
      const agentNotFoundInCurrentEvent = transactionEvents.filter((event) => event.event === 'AGENT_NOT_FOUND').length;

      if (agentNotFoundInCurrentEvent > 0) {
        payloadData.agentNotFoundCount =
          (sbmCustomerOnboardingSummary?.agentNotFoundCount || 0) + agentNotFoundInCurrentEvent;
      }
      const latestTransactionEvent = transactionEvents?.[transactionEvents.length - 1];

      if (
        latestEventData?.data?.type === SpenseWebhookEventDataTypeEnum.SUCCESS &&
        latestEventData?.data?.status &&
        [SpenseWebhookEventStatusEnum.SUCCESS, SpenseWebhookEventStatusEnum.AGENT_SUCCESS].includes(
          latestEventData?.data?.status,
        )
      ) {
        if (
          latestTransactionEvent &&
          ![
            SpenseWebhookTransactionEventEnum.CUSTOMER_ARRIVED,
            SpenseWebhookTransactionEventEnum.CALL_INITIATED,
            SpenseWebhookTransactionEventEnum.CUSTOMER_CONNECTED,
            SpenseWebhookTransactionEventEnum.CALL_COMPLETED,
            SpenseWebhookTransactionEventEnum.AGENT_DECISION,
            SpenseWebhookTransactionEventEnum.AUDITOR_ASSIGNED,
          ].includes(latestTransactionEvent.event as SpenseWebhookTransactionEventEnum)
        ) {
          payloadData.vkycCompletionDate = currentDate;
          payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
          payloadData.refundDate = null;
          payloadData.refundInitiated = false;
        }
      } else {
        if (latestEventData?.data?.status === SpenseWebhookEventStatusEnum.FAILURE) {
          payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.FAILURE;
          payloadData.vkycIssueCount = (sbmCustomerOnboardingSummary?.vkycIssueCount || 0) + 1;
          payloadData.vkycIssueReason = latestTransactionEvent?.data?.reason || '';
        }
      }
    } else if (eventName === 'BANKING_ONBOARDING_VKYC_ISSUE') {
      payloadData.vkycIssueCount = (sbmCustomerOnboardingSummary?.vkycIssueCount || 0) + 1;
      payloadData.vkycIssueReason = latestEventData?.data?.reason;
      payloadData.vkycIssueMessage = latestEventData?.data?.message;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REJECTED;
    } else if (
      eventName === 'BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON' ||
      eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON
    ) {
      payloadData.vkycRejectCount = (sbmCustomerOnboardingSummary?.vkycRejectCount || 0) + 1;
      payloadData.vkycRejectReason = latestEventData?.data?.reason;
      if (!sbmCustomerOnboardingSummary?.vkycFirstRejectionDate) {
        payloadData.vkycFirstRejectionDate = currentDate;
      }
      payloadData.vkycLastRejectionDate = currentDate;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REJECTED;
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED) {
      payloadData.isVkycSkipped = true;
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
      payloadData.refundDate = null;
      payloadData.refundInitiated = false;
    } else if (eventName === 'BANKING_ONBOARDING_CBS_BLOCK_PAYMENT_REFUND') {
      payloadData.refundInitiated = true;
    } else if (eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS) {
      payloadData.refundInitiated = true;
      if (latestEventData?.data?.status === SpenseWebhookEventStatusEnum.SUCCESS) {
        payloadData.refundDate = currentDate;
        payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.REFUNDED;
      }
    }
    if (!payloadData.vkycStatus) {
      payloadData.vkycStatus = sbmCustomerOnboardingSummary?.vkycStatus || CustomerOnboardingVkycStatusEnum.IN_PROGRESS;
    }
    if (
      [
        SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED,
        SpenseEventNamesEnum.BANKING_ONBOARDING_FD_CREATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE,
        SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE,
        SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE,
      ].includes(latestEventData.name as SpenseEventNamesEnum)
    ) {
      payloadData.vkycStatus = CustomerOnboardingVkycStatusEnum.COMPLETED;
      payloadData.vkycCompletionDate = sbmCustomerOnboardingSummary?.vkycCompletionDate || currentDate;
      payloadData.refundDate = null;
      payloadData.refundInitiated = false;
    }

    if (!sbmCustomerOnboardingSummary) {
      const journeyData = await this.getJourneyStartDate(customerId);
      if (journeyData?.journeyStartDate) {
        payloadData = Object.assign(payloadData, { journeyStartDate: journeyData.journeyStartDate });
      }
      await SbmCustomerOnboardingSummary.validateCreate({
        customerId,
        ...payloadData,
      });
    } else {
      await SbmCustomerOnboardingSummary.validateUpdate(sbmCustomerOnboardingSummary.id, payloadData);
    }
  }

  public async updateVkycStatusReason(customerId: number): Promise<void> {
    const spenseTimelineData = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .orderBy('createdAt', 'desc')
      .first();

    if (spenseTimelineData) {
      const latestEvents = spenseTimelineData.response?.event as unknown as SpenseDecryptedDataType26;
      const transactionEvents = latestEvents?.data?.info?.transaction_events?.data || [];
      const latestTransactionEvent = transactionEvents?.[transactionEvents.length - 1];

      if (latestEvents?.data?.status === SpenseWebhookEventStatusEnum.FAILURE && latestTransactionEvent?.data?.reason) {
        await SbmCustomerOnboardingSummary.updateOneBy(
          { customerId },
          {
            vkycIssueReason: latestTransactionEvent?.data?.reason,
          },
        );
      }
    }
  }

  public async syncOnboardingSummaryFromTimeline(customerId: number): Promise<void> {
    let sbmCustomerOnboardingSummary = await SbmCustomerOnboardingSummary.findOneBy({ customerId });
    if (!sbmCustomerOnboardingSummary) {
      sbmCustomerOnboardingSummary = await SbmCustomerOnboardingSummary.validateCreate({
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

    await SbmCustomerOnboardingSummary.validateUpdate(sbmCustomerOnboardingSummary.id, payload);
  }

  private async getJourneyStartDate(customerId: number): Promise<{ journeyStartDate: DateTime } | null> {
    const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ customerId });
    return sbmCustomerDetail ? { journeyStartDate: sbmCustomerDetail.createdAt } : null;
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
    const customerSpenseTimeline = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .orderBy(CustomerSpenseTimeline.columnName('createdAt'), 'desc')
      .first();

    if (!customerSpenseTimeline) {
      return null;
    }

    const eventData = (customerSpenseTimeline.response?.event as SpenseDecryptedDropoffEventDataType) || {};
    return {
      eventName: eventData.name,
      eventCode: eventData.data?.code,
      eventType: eventData.data?.type,
      eventStatus: eventData.data?.status,
      eventMessage: eventData.data?.message,
      errorReason: eventData?.data?.error_reason,
      errorDescription: eventData?.data?.error_description,
      webhookDate: eventData.created_at
        ? DateTime.fromISO(eventData.created_at).isValid
          ? DateTime.fromISO(eventData.created_at).setZone('Asia/Kolkata')
          : DateTime.fromJSDate(new Date(eventData.created_at)).setZone('Asia/Kolkata')
        : DateTime.now(),
    };
  }

  private async getFdPaymentDates(customerId: number): Promise<{ firstDate: DateTime; lastDate: DateTime } | null> {
    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(
        CustomerSpenseTimeline.queryColumn('eventName'),
        SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED,
      )
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          SpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .select(Database.raw('MIN(created_at) as first_date'), Database.raw('MAX(created_at) as last_date'))
      .pojo<{ first_date: DateTime; last_date: DateTime }>()
      .first();

    return result?.first_date ? { firstDate: result.first_date, lastDate: result.last_date } : null;
  }

  private async getAadhaarDates(customerId: number): Promise<{ firstDate: DateTime; lastDate: DateTime } | null> {
    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR)
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn(
          'response',
        )}->'event'->'data'->>'code' = 'BANK_ONBOARDING_AADHAAR_CONFIRMATION_SUCCESS'`,
      )
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          SpenseWebhookEventDataTypeEnum.SUCCESS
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
    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          SpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          SpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .select(Database.raw('MIN(created_at) as first_date'), Database.raw('MAX(created_at) as last_date'))
      .pojo<{ first_date: DateTime; last_date: DateTime }>()
      .first();

    const attempts = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP)
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          SpenseWebhookEventDataTypeEnum.SUCCESS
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
    const result = await CustomerSpenseTimeline.findManyBy({
      customerId,
      eventName: SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS,
    });
    if (!result?.length) {
      return null;
    }
    const totalCount = result.reduce((count, record) => {
      const eventData = (record.response.event as SpenseDecryptedDataType26) || {};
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
    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS)
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'type' = '${
          SpenseWebhookEventDataTypeEnum.SUCCESS
        }'`,
      )
      .andWhereRaw(
        `${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'status' = '${
          SpenseWebhookEventStatusEnum.SUCCESS
        }'`,
      )
      .orderBy(CustomerSpenseTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!result) {
      return null;
    }

    const transactionEventsData = (result.response.event as SpenseDecryptedDataType26)?.data?.info?.transaction_events
      ?.data;
    const latestTransactionEvent = transactionEventsData?.[transactionEventsData.length - 1] || null;
    if (
      ![
        SpenseWebhookTransactionEventEnum.CUSTOMER_ARRIVED,
        SpenseWebhookTransactionEventEnum.CALL_INITIATED,
        SpenseWebhookTransactionEventEnum.CUSTOMER_CONNECTED,
        SpenseWebhookTransactionEventEnum.CALL_COMPLETED,
        SpenseWebhookTransactionEventEnum.AGENT_DECISION,
        SpenseWebhookTransactionEventEnum.AUDITOR_ASSIGNED,
      ].includes(latestTransactionEvent?.event as SpenseWebhookTransactionEventEnum)
    ) {
      return { completionDate: result.createdAt };
    }
    return null;
  }

  private async getVkycIssueData(
    customerId: number,
  ): Promise<{ count: number; reason?: string; message?: string } | null> {
    const countResult = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), 'BANKING_ONBOARDING_VKYC_ISSUE')
      .count('* as count')
      .pojo<{ count: number }>()
      .first();

    const latestResult = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), 'BANKING_ONBOARDING_VKYC_ISSUE')
      .orderBy(CustomerSpenseTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!latestResult) {
      return null;
    }
    return {
      count: countResult?.count || 0,
      reason: (latestResult.response?.event as SpenseDecryptedDropoffEventDataType)?.data?.reason,
      message: (latestResult.response?.event as SpenseDecryptedDropoffEventDataType)?.data?.message,
    };
  }

  private async getVkycRejectionData(
    customerId: number,
  ): Promise<{ count: number; reason?: string; firstDate?: DateTime; lastDate?: DateTime } | null> {
    const rejectionEvents = [
      'BANKING_ONBOARDING_VKYC_AGENT_REJECTION_REASON',
      SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_AUDITOR_REJECTION_REASON,
    ];

    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), rejectionEvents)
      .select(
        Database.raw('COUNT(*) as count'),
        Database.raw('MIN(created_at) as first_date'),
        Database.raw('MAX(created_at) as last_date'),
      )
      .pojo<{ count: number; first_date: DateTime; last_date: DateTime }>()
      .first();

    const latestResult = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), rejectionEvents)
      .orderBy(CustomerSpenseTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!latestResult) {
      return null;
    }

    return {
      count: result?.count || 0,
      reason: (latestResult.response?.event as SpenseDecryptedDropoffEventDataType)?.data?.reason,
      firstDate: result?.first_date,
      lastDate: result?.last_date,
    };
  }

  private async getVkycSkippedStatus(customerId: number): Promise<{ isSkipped: boolean } | null> {
    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhere(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED)
      .first();

    return { isSkipped: !!result };
  }

  private async getRefundData(customerId: number): Promise<{ initiated: boolean; refundDate: DateTime | null }> {
    const refundEvents = ['BANKING_ONBOARDING_CBS_BLOCK_PAYMENT_REFUND', 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS'];

    const result = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.columnName('customerId'), customerId)
      .andWhereIn(CustomerSpenseTimeline.queryColumn('eventName'), refundEvents)
      .orderBy(CustomerSpenseTimeline.queryColumn('createdAt'), 'desc')
      .first();

    if (!result) {
      return { initiated: false, refundDate: null };
    }

    const refunded =
      result.eventName === SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS &&
      (result.response?.event as SpenseDecryptedDropoffEventDataType)?.data?.status ===
        SpenseWebhookEventStatusEnum.SUCCESS
        ? true
        : false;

    return { initiated: true, refundDate: refunded ? result.createdAt : null };
  }
}

export default new SbmCustomerOnboardingSummaryService();
