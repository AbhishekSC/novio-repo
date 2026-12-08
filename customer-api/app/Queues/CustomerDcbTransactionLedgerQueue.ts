// import Event from '@ioc:Adonis/Core/Event';
// import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
// import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerDcbSummaryTimeline, {
  CustomerDcbSummaryTimeLineEventDataType,
} from 'App/Models/CustomerDcbSummaryTimeline';
import CustomerDcbTransactionLedger from 'App/Models/CustomerDcbTransactionLedger';
import CustomerDcbTransactionLedgerQueueLog from 'App/Models/CustomerDcbTransactionLedgerQueueLog';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import {
  CustomerDcbTransactionSubTypeEnum,
  CustomerDcbTransactionTypeEnum,
  DcbCustomerSummaryTimelineEnum,
  DcbQueueStatusEnum,
  DcbSpenseEventNameEnum,
  DcbSpenseWebhookEventDataTypeEnum,
  DcbSpenseWebhookEventStatusEnum,
  DcbSpenseWebhookEventTypeEnumMapping,
} from 'Contracts/enums/DcbSpense';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { CustomerSummaryHistorySourceEnum, ThresholdChangeStatusEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import {
  DcbSpenseDecryptedDataType18,
  DcbSpenseDecryptedDataType2,
  DcbSpenseDecryptedDataType25,
  DcbSpenseDecryptedDataType31,
  DcbSpenseDecryptedDataType33,
  DcbSpenseDecryptedDataType35,
  DcbSpenseDecryptedDataType36,
} from 'Contracts/types/DcbSpense';

import { DateTime } from 'luxon';
// import CleverTapQueue from './CleverTapQueue';
// import MixPanelQueue from './MixPanelQueue';

type PayloadType = { dcbLedgerQueueLogId: number; dcbTimelineId?: number };

export type CustomerDcbTransactionLedgerProcessEventOptionsType = {
  customerId: number;
  dcbTimelineId: number;
  event: DcbSpenseEventNameEnum;
  eventDetails: DcbSpenseDecryptedDataType18 | Record<string, unknown>;
  eventReceivedDate?: DateTime;
  status: DcbQueueStatusEnum;
};

class CustomerDcbTransactionLedgerQueue extends BaseKafkaQueue<PayloadType> {
  // Physical card minimum FD amount (constant across all date ranges)
  private readonly MIN_FD_AMOUNT_PHYSICAL_CARD = 10000;

  private getEffectiveLimits(dcbCustomerDetail: DcbCustomerDetail): { minFdAmount: number; minTopupAmount: number } {
    const fdAmount = dcbCustomerDetail.meta?.fdAmount ? +dcbCustomerDetail.meta.fdAmount : 2000;
    return { minFdAmount: fdAmount, minTopupAmount: 2000 };
  }

  protected async storeError({ dcbLedgerQueueLogId, dcbTimelineId }: PayloadType, error: string): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.CUSTOMER_DCB_TRANSACTION_LEDGER,
      status: 'error',
      error: { message: error },
    });

    if (dcbTimelineId) {
      await DcbTimeline.validateUpdate(dcbTimelineId, {
        isSummaryProcessed: false,
      });
    }

    await CustomerDcbTransactionLedgerQueueLog.validateUpdate(dcbLedgerQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error },
      status: DcbQueueStatusEnum.FAILED,
    });
  }

  public async send(options: CustomerDcbTransactionLedgerProcessEventOptionsType): Promise<void> {
    const dcbTransactionLedgerQueueLog = await CustomerDcbTransactionLedgerQueueLog.validateCreate(options);

    try {
      await this.add({
        dcbLedgerQueueLogId: dcbTransactionLedgerQueueLog.id,
      });
    } catch (error) {
      await this.storeError(
        {
          dcbLedgerQueueLogId: dcbTransactionLedgerQueueLog.id,
          dcbTimelineId: dcbTransactionLedgerQueueLog.dcbTimelineId,
        },
        error,
      );
    }
  }

  public async retry({ dcbLedgerQueueLogId, dcbTimelineId }: PayloadType): Promise<void> {
    try {
      await this.add({ dcbLedgerQueueLogId });
    } catch (error) {
      await this.storeError({ dcbLedgerQueueLogId, dcbTimelineId }, error);
    }
  }

  public async process({ dcbLedgerQueueLogId }: PayloadType): Promise<boolean> {
    const dcbTransactionLedgerQueueLog = await CustomerDcbTransactionLedgerQueueLog.find(dcbLedgerQueueLogId);
    if (dcbTransactionLedgerQueueLog?.processed) {
      return true;
    }

    if (!dcbTransactionLedgerQueueLog?.event) {
      return false;
    }

    try {
      const { customerId, event, eventDetails, dcbTimelineId } = dcbTransactionLedgerQueueLog;
      let existingCustomerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId });
      const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId });
      if (!dcbCustomerDetail) {
        throw 'Dcb Customer Detail not found';
      }
      const eventReceivedDate = DateTime.fromJSDate(new Date(String(dcbTransactionLedgerQueueLog.eventReceivedDate)));

      const dcbTimeline = await DcbTimeline.find(dcbTimelineId);

      if (!dcbTimeline) {
        throw 'Dcb Timeline not found';
      }

      const existingLedgerEntryForTimeline = await CustomerDcbTransactionLedger.query()
        .where(CustomerDcbTransactionLedger.queryColumn('dcbTimelineId'), dcbTimelineId)
        .first();

      if (dcbTimeline.isSummaryProcessed || existingLedgerEntryForTimeline) {
        Object.assign(dcbTransactionLedgerQueueLog, {
          processedAt: DateTime.now(),
          processed: true,
          error: false,
          status: DcbQueueStatusEnum.ABORT,
          remark: DcbTimeline
            ? 'Skipped: timeline event already marked as processed by another run'
            : 'Skipped: a ledger entry already exists for this timeline event',
        });
        await dcbTransactionLedgerQueueLog.save();
        return true;
      }

      let eventDataPayload: CustomerDcbSummaryTimeLineEventDataType = {}; // change this

      const customerDcbSummary: Partial<CustomerDcbSummary> = {};

      const customerDcbTransactionLedger: Partial<CustomerDcbTransactionLedger> = {
        customerId,
        eventName: event,
        dcbTimelineId,
      };
      let createCustomerDcbTransactionLedger = false;

      let type: string | null = null;
      let status: string | null = null;
      let thresholdChangeStatus: ThresholdChangeStatusEnum | null = null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const eventPayload: any = eventDetails?.event;

      const eventCreationDate = (eventPayload as DcbSpenseDecryptedDataType2)?.created_at;

      const incomingCreatedAt = this.getEventCreatedAt(eventCreationDate);

      switch (event) {
        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS:
          type = (eventPayload as DcbSpenseDecryptedDataType18)?.data?.type || null;
          status = (eventPayload as DcbSpenseDecryptedDataType18)?.data?.status || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS && status === DcbSpenseWebhookEventStatusEnum.PAID) {
            customerDcbSummary.billPaid = true;
            customerDcbSummary.paymentOverdue = false;
            const statusChangedDate = (eventPayload as DcbSpenseDecryptedDataType18)?.created_at;
            customerDcbSummary.statusChangeDate = Utils.formatDate(statusChangedDate as string)?.toJSDate();
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_UTILIZATION:
          type = (eventPayload as DcbSpenseDecryptedDataType25)?.data?.type || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            const usageStr = (dcbTransactionLedgerQueueLog.eventDetails?.event as DcbSpenseDecryptedDataType25)?.data
              ?.usage;
            const usage = usageStr ? parseFloat(usageStr.replace('%', '')) : null;

            if (usage !== null) {
              eventDataPayload = {
                creditUtilization: usage,
              };
              let creditLimit = existingCustomerDcbSummary?.creditLimit ?? null;
              const transactionsEnabled = !existingCustomerDcbSummary?.transactionsEnabled ? true : undefined;
              const virtualCardActivated = !existingCustomerDcbSummary?.virtualCardActivated ? true : undefined;
              const oldUtilizationPercent = existingCustomerDcbSummary?.cardUtilization ?? null;
              const createdAt = incomingCreatedAt
                ? incomingCreatedAt
                : eventReceivedDate
                ? eventReceivedDate
                : undefined;
              let thresholdValue;

              if (!creditLimit) {
                const { minFdAmount } = this.getEffectiveLimits(dcbCustomerDetail);

                // Check if customer is physical card eligible from summary OR from timeline
                const isPhysicalCardEligible = await this.isCustomerPhysicalCardEligible(
                  customerId,
                  existingCustomerDcbSummary?.physicalCardEligible,
                  createdAt,
                );

                thresholdValue = isPhysicalCardEligible ? this.MIN_FD_AMOUNT_PHYSICAL_CARD : minFdAmount;

                creditLimit = (thresholdValue / 100) * 90;
                thresholdChangeStatus = ThresholdChangeStatusEnum.INCREASE;
              }

              let previousUtilization = oldUtilizationPercent;

              if (previousUtilization !== null) {
                const recentTransactionLedger = await CustomerDcbTransactionLedger.query()
                  .where(CustomerDcbTransactionLedger.queryColumn('customerId'), customerId)
                  .orderBy(CustomerDcbTransactionLedger.queryColumn('createdAt'), 'desc')
                  .first();

                const thresholdChanged =
                  existingCustomerDcbSummary?.threshold &&
                  recentTransactionLedger?.threshold !== existingCustomerDcbSummary.threshold;

                if (thresholdChanged && recentTransactionLedger && existingCustomerDcbSummary) {
                  previousUtilization =
                    recentTransactionLedger.totalUtilized / (existingCustomerDcbSummary.creditLimit / 100);
                }
              }

              const { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate } =
                await this.checkForBillPaymentStatus({
                  customerId,
                  dcbTimelineId,
                });

              let transactionType: CustomerDcbTransactionTypeEnum | null = null;
              let subType: CustomerDcbTransactionSubTypeEnum | null = null;

              previousUtilization = previousUtilization ?? 0;
              let hasDpd = existingCustomerDcbSummary?.hasDpd;
              if (isRecentBillPayment) {
                if (usage >= previousUtilization) {
                  await this.handleCompleteBillPaymentUpdate({
                    customerId,
                    threshold: existingCustomerDcbSummary?.threshold ?? thresholdValue,
                    creditLimit,
                    createdAt: payBillCreatedDate ?? undefined,
                    event,
                    dcbTimelineId,
                    thresholdChangeStatus,
                    previousUtilization,
                  });

                  const updatedSummary = await CustomerDcbSummary.findOneBy({ customerId });
                  existingCustomerDcbSummary = updatedSummary ?? existingCustomerDcbSummary;

                  previousUtilization = existingCustomerDcbSummary?.cardUtilization ?? 0;

                  if (usage > previousUtilization) {
                    transactionType = CustomerDcbTransactionTypeEnum.DEBIT;
                    subType = CustomerDcbTransactionSubTypeEnum.SUCCESS;
                  }
                } else if (usage < previousUtilization) {
                  transactionType = CustomerDcbTransactionTypeEnum.CREDIT;
                  subType = CustomerDcbTransactionSubTypeEnum.PAYBILL;

                  if (usage === 0) {
                    hasDpd = false;
                  }
                }
              } else if (isPendingBillPayment) {
                // Consistent with isRecentBillPayment: track net change (Option A)
                // Only call handleCompleteBillPaymentUpdate when usage >= previousUtilization
                // (indicating full payment happened, then new spending)
                if (usage >= previousUtilization) {
                  await this.handleCompleteBillPaymentUpdate({
                    customerId,
                    threshold: existingCustomerDcbSummary?.threshold ?? thresholdValue,
                    creditLimit,
                    createdAt,
                    event,
                    dcbTimelineId,
                    thresholdChangeStatus,
                    previousUtilization,
                  });

                  const updatedSummary = await CustomerDcbSummary.findOneBy({ customerId });

                  existingCustomerDcbSummary = updatedSummary ?? existingCustomerDcbSummary;

                  previousUtilization = existingCustomerDcbSummary?.cardUtilization ?? 0;

                  if (usage > previousUtilization) {
                    transactionType = CustomerDcbTransactionTypeEnum.DEBIT;
                    subType = CustomerDcbTransactionSubTypeEnum.SUCCESS;
                  }
                } else if (usage < previousUtilization) {
                  transactionType = CustomerDcbTransactionTypeEnum.CREDIT;
                  subType = CustomerDcbTransactionSubTypeEnum.PAYBILL;
                }
                if (usage === 0) {
                  hasDpd = false;
                }
              } else {
                if (usage < previousUtilization) {
                  transactionType = CustomerDcbTransactionTypeEnum.CREDIT;
                  subType = CustomerDcbTransactionSubTypeEnum.REVERSAL;
                } else if (usage > previousUtilization) {
                  transactionType = CustomerDcbTransactionTypeEnum.DEBIT;
                  subType = CustomerDcbTransactionSubTypeEnum.SUCCESS;
                }
              }

              const transactionValue =
                creditLimit && transactionType
                  ? this.calculateTransactionValue((type = transactionType), creditLimit, previousUtilization, usage)
                  : null;

              if (transactionType && subType && transactionValue !== null && creditLimit) {
                createCustomerDcbTransactionLedger = true;
                const { totalUtilization, totalUtilized, availableLimit, numberOfTransactions } =
                  await this.calculateCustomerLedgerSummary(customerId, {
                    type: transactionType,
                    subType: subType,
                    transactionValue,
                    creditLimit,
                  });

                Object.assign(customerDcbTransactionLedger, {
                  utilizationReceived: usage,
                  threshold: existingCustomerDcbSummary?.threshold ?? thresholdValue,
                  creditLimit,
                  totalUtilization,
                  totalUtilized,
                  availableLimit,
                  type: transactionType,
                  subType,
                  transactionValue,
                  createdAt,
                });

                Object.assign(customerDcbSummary, {
                  threshold: existingCustomerDcbSummary?.threshold ?? thresholdValue,
                  creditLimit,
                  cardUtilization: totalUtilization,
                  totalUtilization,
                  totalUtilized,
                  availableLimit,
                  hasDpd,
                  transactionsEnabled,
                  totalTransactionAmount: totalUtilized,
                  numberOfTransactions,
                  virtualCardActivated,
                });
              } else if (hasDpd === false) {
                Object.assign(customerDcbSummary, { hasDpd });
              }
            }
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD:
          type = (eventPayload as DcbSpenseDecryptedDataType31)?.data?.type || null;

          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            thresholdChangeStatus = (eventPayload as DcbSpenseDecryptedDataType31)?.data?.value || null;
            const newThreshold = Number((eventPayload as DcbSpenseDecryptedDataType31)?.data?.threshold) || null;

            if (newThreshold && thresholdChangeStatus) {
              const threshold = await this.getUpdatedThreshold(
                customerId,
                newThreshold,
                existingCustomerDcbSummary?.threshold ?? null,
                thresholdChangeStatus,
                dcbTimelineId,
                dcbCustomerDetail,
                incomingCreatedAt ?? eventReceivedDate,
              );

              if (threshold !== null) {
                const creditLimit = (threshold / 100) * 90;

                Object.assign(customerDcbSummary, {
                  threshold,
                  creditLimit,
                });
              }
            }
          }

          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS:
          type = (eventPayload as DcbSpenseDecryptedDataType36)?.data?.type || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.topUpsDone = true;

            customerDcbSummary.totalTopUps = existingCustomerDcbSummary?.totalTopUps
              ? existingCustomerDcbSummary?.totalTopUps + 1
              : 1;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS:
          type = (eventPayload as DcbSpenseDecryptedDataType33)?.data?.type || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.physicalCardActivated = true;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ORDER:
          type = (eventPayload as DcbSpenseDecryptedDataType35)?.data?.type || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.physicalCardEligible = true;
          }
          break;

        case DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION:
          type = (eventPayload as DcbSpenseDecryptedDataType36)?.data?.type || null;
          if (type === DcbSpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerDcbSummary.hasDpd = true;
          }
          break;
        default:
          throw 'This Event is not handled in this queue';
      }

      const timelineType = this.getDcbCustomerSummaryTimelineType(event);

      if (timelineType) {
        await CustomerDcbSummaryTimeline.validateCreate({
          customerId,
          type: timelineType,
          event,
          eventData: eventDataPayload,
          dcbTimelineId,
          createdAt: incomingCreatedAt ? incomingCreatedAt : eventReceivedDate ? eventReceivedDate : undefined,
        });
      }

      for (const [key, value] of Object.entries(customerDcbSummary)) {
        if (value !== null && value !== '' && value !== undefined) {
          const existingValue = existingCustomerDcbSummary
            ? existingCustomerDcbSummary?.[key as keyof typeof existingCustomerDcbSummary]
            : undefined;

          await CustomerSummaryHistory.validateCreate({
            customerId,
            event: dcbTransactionLedgerQueueLog.event,
            key,
            oldValue: existingValue?.toString(),
            newValue: value.toString(),
            dcbTimelineId,
            source: CustomerSummaryHistorySourceEnum.DCB,
            thresholdChangeStatus: thresholdChangeStatus ?? undefined,
          });
        }
      }

      if (!existingCustomerDcbSummary) {
        customerDcbSummary.customerId = customerId;
        await CustomerDcbSummary.validateCreate(customerDcbSummary);
      } else {
        await CustomerDcbSummary.validateUpdate(existingCustomerDcbSummary.id, customerDcbSummary);
      }
      if (createCustomerDcbTransactionLedger) {
        await CustomerDcbTransactionLedger.validateCreate(customerDcbTransactionLedger);
      }

      Object.assign(dcbTimeline, {
        isSummaryProcessed: true,
      });

      await dcbTimeline.save();

      Object.assign(dcbTransactionLedgerQueueLog, {
        processedAt: DateTime.now(),
        processed: true,
        error: false,
        status: DcbQueueStatusEnum.SUCCESS,
      });

      await dcbTransactionLedgerQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        {
          dcbLedgerQueueLogId: dcbTransactionLedgerQueueLog.id,
          dcbTimelineId: dcbTransactionLedgerQueueLog.dcbTimelineId,
        },
        error,
      );
      return false;
    }
  }

  public getDcbCustomerSummaryTimelineType(
    eventName: DcbSpenseEventNameEnum,
  ): DcbCustomerSummaryTimelineEnum | undefined {
    for (const [type, events] of Object.entries(DcbSpenseWebhookEventTypeEnumMapping)) {
      if (events.includes(eventName)) {
        return type as DcbCustomerSummaryTimelineEnum;
      }
    }
    return undefined;
  }

  private async getUpdatedThreshold(
    customerId: number,
    newThreshold: number,
    existingThreshold: number | null,
    status: ThresholdChangeStatusEnum,
    dcbTimelineId: number,
    dcbCustomerDetail: DcbCustomerDetail,
    eventDate?: DateTime,
  ): Promise<number | null> {
    try {
      if (typeof newThreshold !== 'number' || isNaN(newThreshold)) {
        return null;
      }

      const { minTopupAmount } = this.getEffectiveLimits(dcbCustomerDetail);

      let limitEnhancedRecently = false;

      const currentThresholdSpenseTimelineEvent = await DcbTimeline.find(dcbTimelineId);

      if (currentThresholdSpenseTimelineEvent) {
        // Use createdAt as DcbTimeline doesn't have eventCreatedAt
        const currentThresholdEventTime = currentThresholdSpenseTimelineEvent.createdAt;

        // Look for ENHANCE_LIMIT events up to currentThreshold + 2min
        const currentThresholdPlusTwoMin = currentThresholdEventTime.plus({ minutes: 2 });

        const recentEnhanceLimitUpdate = await DcbTimeline.query()
          .where(DcbTimeline.queryColumn('customerId'), customerId)
          .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS)
          .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
            DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
          ])
          .where(DcbTimeline.queryColumn('createdAt'), '<=', currentThresholdPlusTwoMin.toJSDate())
          .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
          .first();

        if (recentEnhanceLimitUpdate) {
          const enhanceLimitEventTime = recentEnhanceLimitUpdate.createdAt;

          // If ENHANCE_LIMIT is AFTER currentThreshold (within 2min window), it's definitely related
          if (enhanceLimitEventTime > currentThresholdEventTime) {
            limitEnhancedRecently = true;
          } else {
            // ENHANCE_LIMIT is BEFORE currentThreshold - use count-based logic
            // Count threshold events between ENHANCE_LIMIT and current threshold
            const [{ count }] = await DcbTimeline.query()
              .pojo<CountType>()
              .count('*')
              .where(DcbTimeline.queryColumn('customerId'), customerId)
              .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD)
              .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
                DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
              ])
              .where(DcbTimeline.queryColumn('createdAt'), '>=', enhanceLimitEventTime.toJSDate())
              .where(DcbTimeline.queryColumn('createdAt'), '<=', currentThresholdEventTime.toJSDate());

            // If count = 1 (only the current threshold event), then limitEnhancedRecently = true
            limitEnhancedRecently = count === 1;
          }
        }
      }

      const customerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId });

      // Check if customer is physical card eligible from summary OR from timeline
      // This handles the case where ORDER event exists but hasn't updated summary yet
      const isPhysicalCardEligible = await this.isCustomerPhysicalCardEligible(
        customerId,
        customerDcbSummary?.physicalCardEligible,
        eventDate,
      );

      switch (status) {
        case ThresholdChangeStatusEnum.INCREASE: {
          // Formula: max(existing + minTopup, newThreshold)
          // For physical card: max(10000, existing + minTopup, newThreshold)
          if (isPhysicalCardEligible) {
            return Math.max(this.MIN_FD_AMOUNT_PHYSICAL_CARD, (existingThreshold ?? 0) + minTopupAmount, newThreshold);
          }

          return Math.max((existingThreshold ?? 0) + minTopupAmount, newThreshold);
        }

        case ThresholdChangeStatusEnum.NO_CHANGE:
          if (limitEnhancedRecently) {
            // Top-up done but threshold didn't cross
            // Formula: max(existing + minTopup, newThreshold)
            // For physical card: max(10000, existing + minTopup, newThreshold)
            if (isPhysicalCardEligible) {
              return Math.max(
                this.MIN_FD_AMOUNT_PHYSICAL_CARD,
                (existingThreshold ?? 0) + minTopupAmount,
                newThreshold,
              );
            } else {
              return Math.max((existingThreshold ?? 0) + minTopupAmount, newThreshold);
            }
          }

          // NO_CHANGE without recent limit enhancement means FD decreased but didn't cross threshold
          // Formula: max(0, min(existing - minTopup, newThreshold))
          // For physical card: max(10000, min(existing - minTopup, newThreshold))
          if (isPhysicalCardEligible) {
            return Math.max(
              this.MIN_FD_AMOUNT_PHYSICAL_CARD,
              Math.min((existingThreshold ?? 0) - minTopupAmount, newThreshold),
            );
          }
          return Math.max(0, Math.min((existingThreshold ?? 0) - minTopupAmount, newThreshold));

        case ThresholdChangeStatusEnum.DECREASE:
          // FD withdrawal that crossed down
          // Formula: max(0, min(existing - minTopup, newThreshold)) - prioritize lower bank threshold
          // Physical card: max(10000, min(existing - minTopup, newThreshold))
          if (isPhysicalCardEligible) {
            return Math.max(
              this.MIN_FD_AMOUNT_PHYSICAL_CARD,
              Math.min((existingThreshold ?? 0) - minTopupAmount, newThreshold),
            );
          }
          return Math.max(0, Math.min((existingThreshold ?? 0) - minTopupAmount, newThreshold));

        default:
          return null;
      }
    } catch (error) {
      throw error;
    }
  }

  private async checkForBillPaymentStatus({
    customerId,
    dcbTimelineId,
  }: {
    customerId: number;
    dcbTimelineId: number;
  }): Promise<{
    isRecentBillPayment: boolean;
    isPendingBillPayment: boolean;
    payBillCreatedDate: DateTime | null;
  }> {
    try {
      let isRecentBillPayment = false;
      let isPendingBillPayment = false;
      let payBillCreatedDate = null;

      const currentEvent = await DcbTimeline.find(dcbTimelineId);
      if (!currentEvent) {
        return { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate };
      }

      // Use createdAt as DcbTimeline doesn't have eventCreatedAt
      const currentEventCreatedAt = currentEvent.createdAt;

      const utilizationCreatedAt = currentEventCreatedAt.toJSDate();
      const oneHourBefore = currentEventCreatedAt.minus({ hours: 1 });

      // 1. Find the latest successful, paid bill before the utilization event
      const latestSuccessfulBillPayment = await DcbTimeline.query()
        .where(DcbTimeline.queryColumn('customerId'), customerId)
        .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS)
        .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
        ])
        .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'status' = ?`, [
          DcbSpenseWebhookEventStatusEnum.PAID,
        ])
        .where(DcbTimeline.queryColumn('createdAt'), '<=', utilizationCreatedAt)
        .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
        .first();

      if (!latestSuccessfulBillPayment) {
        return { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate };
      }

      const eventCreationDate = (latestSuccessfulBillPayment.response.event as DcbSpenseDecryptedDataType2)?.created_at;

      const billCreatedDate = this.getEventCreatedAt(eventCreationDate);

      const latestSuccessfulBillPaymentCreatedAt = latestSuccessfulBillPayment.createdAt;

      payBillCreatedDate = billCreatedDate ?? latestSuccessfulBillPaymentCreatedAt;

      // 2. Count if any UTILIZATION event happened between bill and current utilization
      const [{ count }] = await DcbTimeline.query()
        .pojo<CountType>()
        .count('*')
        .where(DcbTimeline.queryColumn('customerId'), customerId)
        .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_UTILIZATION)
        .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
          DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
        ])
        .where(DcbTimeline.queryColumn('createdAt'), '<=', utilizationCreatedAt)
        .where(DcbTimeline.queryColumn('createdAt'), '>=', latestSuccessfulBillPaymentCreatedAt.toJSDate());

      const utilizationCountAfterPayment = Number(count);

      if (
        latestSuccessfulBillPaymentCreatedAt >= oneHourBefore &&
        latestSuccessfulBillPaymentCreatedAt <= currentEventCreatedAt &&
        utilizationCountAfterPayment === 1
      ) {
        isRecentBillPayment = true;
      } else if (utilizationCountAfterPayment === 1) {
        isPendingBillPayment = true;
      }

      return {
        isRecentBillPayment,
        isPendingBillPayment,
        payBillCreatedDate,
      };
    } catch (error) {
      throw error;
    }
  }

  private calculateTransactionValue(
    type: CustomerDcbTransactionTypeEnum,
    creditLimit: number,
    previousUtilization: number | null,
    currentUtilization: number,
  ): number {
    const factor = creditLimit / 100;

    if (type === CustomerDcbTransactionTypeEnum.CREDIT) {
      // For CREDIT (payment/reversal), if no previous utilization exists,
      // there's nothing to credit - return 0
      if (previousUtilization === null || previousUtilization === 0) {
        return 0;
      }
      const delta = Math.max(0, previousUtilization - currentUtilization);
      const transactionValue = factor * (currentUtilization === 0 ? previousUtilization : delta);
      return Math.max(0, transactionValue);
    }

    // Debit case
    if (previousUtilization === null) {
      return Math.max(0, factor * currentUtilization);
    }
    return Math.max(0, factor * (currentUtilization - previousUtilization));
  }

  private async handleCompleteBillPaymentUpdate({
    customerId,
    threshold,
    creditLimit,
    createdAt,
    event,
    dcbTimelineId,
    thresholdChangeStatus,
    previousUtilization,
  }: {
    customerId: number;
    threshold: number | undefined;
    creditLimit: number;
    createdAt: DateTime | undefined;
    event: DcbSpenseEventNameEnum;
    dcbTimelineId: number;
    thresholdChangeStatus: ThresholdChangeStatusEnum | null;
    previousUtilization: number;
  }): Promise<{
    customerDcbTransactionLedger: CustomerDcbTransactionLedger | null;
  }> {
    if (previousUtilization === 0) {
      return { customerDcbTransactionLedger: null };
    }
    const existingCustomerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId });

    const transactionValue = this.calculateTransactionValue(
      CustomerDcbTransactionTypeEnum.CREDIT,
      creditLimit,
      previousUtilization,
      0,
    );
    const { totalUtilization, totalUtilized, availableLimit, numberOfTransactions } =
      await this.calculateCustomerLedgerSummary(customerId, {
        type: CustomerDcbTransactionTypeEnum.CREDIT,
        subType: CustomerDcbTransactionSubTypeEnum.PAYBILL,
        transactionValue,
        creditLimit,
      });

    const customerDcbSummary: Partial<CustomerDcbSummary> = {};

    Object.assign(customerDcbSummary, {
      threshold,
      creditLimit,
      cardUtilization: totalUtilization,
      totalUtilization,
      totalUtilized,
      availableLimit,
      totalTransactionAmount: totalUtilized,
      numberOfTransactions,
    });

    if (!existingCustomerDcbSummary) {
      customerDcbSummary.customerId = customerId;
      await CustomerDcbSummary.validateCreate(customerDcbSummary);
    } else {
      await CustomerDcbSummary.validateUpdate(existingCustomerDcbSummary.id, customerDcbSummary);
    }
    for (const [key, value] of Object.entries(customerDcbSummary)) {
      if (value !== null && value !== '' && value !== undefined) {
        const existingValue = existingCustomerDcbSummary
          ? existingCustomerDcbSummary?.[key as keyof typeof existingCustomerDcbSummary]
          : undefined;

        await CustomerSummaryHistory.validateCreate({
          customerId,
          event,
          key,
          oldValue: existingValue?.toString(),
          newValue: value.toString(),
          dcbTimelineId,
          source: CustomerSummaryHistorySourceEnum.DCB,
          thresholdChangeStatus: key === 'threshold' && thresholdChangeStatus ? thresholdChangeStatus : undefined,
        });
      }
    }

    const customerDcbTransactionLedger = await CustomerDcbTransactionLedger.validateCreate({
      customerId,
      utilizationReceived: 0,
      threshold,
      creditLimit,
      totalUtilization,
      totalUtilized,
      availableLimit,
      transactionValue,
      type: CustomerDcbTransactionTypeEnum.CREDIT,
      subType: CustomerDcbTransactionSubTypeEnum.PAYBILL,
      createdAt,
      eventName: event,
      isManualEntry: true,
      dcbTimelineId,
    });

    return {
      customerDcbTransactionLedger,
    };
  }

  private async calculateCustomerLedgerSummary(
    customerId: number,
    customerDcbTransactionLedgerDetails: {
      type: CustomerDcbTransactionTypeEnum;
      subType: CustomerDcbTransactionSubTypeEnum;
      transactionValue: number;
      creditLimit: number;
    },
  ): Promise<{
    totalUtilized: number;
    totalUtilization: number;
    availableLimit: number;
    numberOfTransactions: number;
  }> {
    const transactionsLedger = await CustomerDcbTransactionLedger.query()
      .where(CustomerDcbTransactionLedger.queryColumn('customerId'), customerId)
      .orderBy(CustomerDcbTransactionLedger.queryColumn('createdAt'));

    let creditTotal = 0;
    let debitTotal = 0;
    let numberOfTransactions = 0;

    for (const ledger of transactionsLedger) {
      if (ledger.type === CustomerDcbTransactionTypeEnum.CREDIT) {
        creditTotal += ledger.transactionValue;
      } else if (ledger.type === CustomerDcbTransactionTypeEnum.DEBIT) {
        debitTotal += ledger.transactionValue;
        numberOfTransactions += 1;
      }
    }

    const { type, transactionValue, creditLimit } = customerDcbTransactionLedgerDetails;

    if (type === CustomerDcbTransactionTypeEnum.CREDIT) {
      creditTotal += transactionValue;
    } else if (type === CustomerDcbTransactionTypeEnum.DEBIT) {
      debitTotal += transactionValue;
      numberOfTransactions += 1;
    }

    // Since threshold credits are not recorded in the ledger, calculate net utilization as debits minus credits
    let totalUtilized = debitTotal - creditTotal;
    totalUtilized = Math.max(0, totalUtilized);

    const totalUtilization = Math.round((totalUtilized / creditLimit) * 100);

    return {
      totalUtilized: totalUtilized,
      totalUtilization,
      availableLimit: Math.max(0, creditLimit - totalUtilized),
      numberOfTransactions,
    };
  }

  private async isCustomerPhysicalCardEligible(
    customerId: number,
    summaryEligible?: boolean,
    currentEventDate?: DateTime,
  ): Promise<boolean> {
    if (summaryEligible) {
      return true;
    }

    if (!currentEventDate) {
      return false;
    }

    const physicalCardOrderEvent = await DcbTimeline.query()
      .where(DcbTimeline.queryColumn('customerId'), customerId)
      .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ORDER)
      .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
        DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
      ])
      .first();

    if (!physicalCardOrderEvent) {
      return false;
    }

    const previousThresholdEvent = await DcbTimeline.query()
      .where(DcbTimeline.queryColumn('customerId'), customerId)
      .where(DcbTimeline.queryColumn('eventName'), DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD)
      .whereRaw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
        DcbSpenseWebhookEventDataTypeEnum.SUCCESS,
      ])
      .where(DcbTimeline.queryColumn('createdAt'), '<', currentEventDate.toJSDate())
      .orderBy(DcbTimeline.queryColumn('createdAt'), 'desc')
      .first();

    const orderEventTime = physicalCardOrderEvent.createdAt;

    const currentThresholdPlusTwoMin = currentEventDate.plus({ minutes: 2 });

    if (previousThresholdEvent) {
      const previousThresholdEventTime = previousThresholdEvent.createdAt;
      const previousThresholdPlusTwoMin = previousThresholdEventTime.plus({ minutes: 2 });

      if (orderEventTime > previousThresholdPlusTwoMin && orderEventTime <= currentThresholdPlusTwoMin) {
        return true;
      }
    } else {
      if (orderEventTime <= currentThresholdPlusTwoMin) {
        return true;
      }
    }

    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getEventCreatedAt(createdAt: string | undefined): DateTime | null {
    if (!createdAt) {
      return null;
    }

    const fromISO = DateTime.fromISO(createdAt);
    if (fromISO.isValid) {
      return fromISO.setZone('utc').plus(Utils.IST_OFFSET);
    }

    const fromDate = DateTime.fromJSDate(new Date(createdAt));
    if (fromDate.isValid) {
      return fromDate.setZone('utc').plus(Utils.IST_OFFSET);
    }

    return null;
  }
}

export default new CustomerDcbTransactionLedgerQueue();
