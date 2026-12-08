// import Event from '@ioc:Adonis/Core/Event';
// import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
// import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmSummaryTimeline, {
  CustomerSbmSummaryTimeLineEventDataType,
} from 'App/Models/CustomerSbmSummaryTimeline';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';
import { BaseKafkaQueue } from 'App/Queues/BaseKafkaQueue';
import CustomerSpenseService from 'App/Services/CustomerSpenseService';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  CustomerSbmSummaryTimelineEnum,
  CustomerSbmTransactionSubTypeEnum,
  CustomerSbmTransactionTypeEnum,
  CustomerSummaryHistorySourceEnum,
  SbmQueueStatusEnum,
  SpenseEventNamesEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookEventStatusEnum,
  SpenseWebhookEventTypeEnumMapping,
  ThresholdChangeStatusEnum,
} from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import {
  SpenseDecryptedDataType,
  SpenseDecryptedDataType18,
  SpenseDecryptedDataType2,
  SpenseDecryptedDataType25,
  SpenseDecryptedDataType31,
  SpenseDecryptedDataType33,
  SpenseDecryptedDataType35,
  SpenseDecryptedDataType36,
} from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
// import CleverTapQueue from './CleverTapQueue';
// import MixPanelQueue from './MixPanelQueue';

type PayloadType = { sbmLedgerQueueLogId: number; customerSpenseTimelineId?: number };

export type CustomerSbmTransactionLedgerProcessEventOptionsType = {
  customerId: number;
  customerSpenseTimelineId: number;
  event: SpenseEventNamesEnum;
  eventDetails: SpenseDecryptedDataType | Record<string, unknown>;
  eventReceivedDate?: DateTime;
  status: SbmQueueStatusEnum;
};

class CustomerSbmTransactionLedgerQueue extends BaseKafkaQueue<PayloadType> {
  // Physical card minimum FD amount (constant across all date ranges)
  private readonly MIN_FD_AMOUNT_PHYSICAL_CARD = 10000;

  // Date boundaries for FD and top-up limit changes
  private readonly LIMIT_CHANGE_DATE_1 = DateTime.fromISO('2025-12-03').startOf('day');

  private readonly LIMIT_CHANGE_DATE_2 = DateTime.fromISO('2025-12-21').startOf('day');

  /**
   * Get FD and top-up limits based on effective date ranges:
   * - Before 3 Dec 2025: Min FD = ₹5,000, Min Top-up = ₹5,000
   * - 3 Dec 2025 to 20 Dec 2025: Min FD = ₹2,000, Min Top-up = ₹2,000
   * - From 21 Dec 2025 onwards: Min FD = ₹2,000, Min Top-up = ₹500
   */
  private getEffectiveLimits(eventDate?: DateTime): { minFdAmount: number; minTopupAmount: number } {
    const effectiveDate = eventDate ?? DateTime.now();

    if (effectiveDate < this.LIMIT_CHANGE_DATE_1) {
      // Before 3 Dec 2025
      return { minFdAmount: 5000, minTopupAmount: 5000 };
    } else if (effectiveDate < this.LIMIT_CHANGE_DATE_2) {
      // 3 Dec 2025 to 20 Dec 2025
      return { minFdAmount: 2000, minTopupAmount: 2000 };
    } else {
      // From 21 Dec 2025 onwards
      return { minFdAmount: 2000, minTopupAmount: 500 };
    }
  }

  protected async storeError(
    { sbmLedgerQueueLogId, customerSpenseTimelineId }: PayloadType,
    error: string,
  ): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.CUSTOMER_SBM_TRANSACTION_LEDGER,
      status: 'error',
      error: { message: error },
    });

    if (customerSpenseTimelineId) {
      await CustomerSpenseTimeline.validateUpdate(customerSpenseTimelineId, {
        isSummaryProcessed: false,
      });
    }

    await CustomerSbmTransactionLedgerQueueLog.validateUpdate(sbmLedgerQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error },
      status: SbmQueueStatusEnum.FAILED,
    });
  }

  public async send(options: CustomerSbmTransactionLedgerProcessEventOptionsType): Promise<void> {
    const sbmTransactionLedgerQueueLog = await CustomerSbmTransactionLedgerQueueLog.validateCreate(options);

    try {
      await this.add({
        sbmLedgerQueueLogId: sbmTransactionLedgerQueueLog.id,
      });
    } catch (error) {
      await this.storeError(
        {
          sbmLedgerQueueLogId: sbmTransactionLedgerQueueLog.id,
          customerSpenseTimelineId: sbmTransactionLedgerQueueLog.customerSpenseTimelineId,
        },
        error,
      );
    }
  }

  public async retry({ sbmLedgerQueueLogId, customerSpenseTimelineId }: PayloadType): Promise<void> {
    try {
      await this.add({ sbmLedgerQueueLogId });
    } catch (error) {
      await this.storeError({ sbmLedgerQueueLogId, customerSpenseTimelineId }, error);
    }
  }

  public async process({ sbmLedgerQueueLogId }: PayloadType): Promise<boolean> {
    const sbmTransactionLedgerQueueLog = await CustomerSbmTransactionLedgerQueueLog.find(sbmLedgerQueueLogId);
    if (sbmTransactionLedgerQueueLog?.processed) {
      return true;
    }

    if (!sbmTransactionLedgerQueueLog?.event) {
      return false;
    }

    try {
      const { customerId, event, eventDetails, customerSpenseTimelineId } = sbmTransactionLedgerQueueLog;
      let existingCustomerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });
      const eventReceivedDate = DateTime.fromJSDate(new Date(String(sbmTransactionLedgerQueueLog.eventReceivedDate)));

      const customerSpenseTimeline = await CustomerSpenseTimeline.find(customerSpenseTimelineId);

      if (!customerSpenseTimeline) {
        throw 'Customer Spense Timeline not found';
      }

      const existingLedgerEntryForTimeline = await CustomerSbmTransactionLedger.query()
        .where(CustomerSbmTransactionLedger.queryColumn('customerSpenseTimelineId'), customerSpenseTimelineId)
        .first();

      if (customerSpenseTimeline.isSummaryProcessed || existingLedgerEntryForTimeline) {
        Object.assign(sbmTransactionLedgerQueueLog, {
          processedAt: DateTime.now(),
          processed: true,
          error: false,
          status: SbmQueueStatusEnum.ABORT,
          remark: customerSpenseTimeline.isSummaryProcessed
            ? 'Skipped: timeline event already marked as processed by another run'
            : 'Skipped: a ledger entry already exists for this timeline event',
        });
        await sbmTransactionLedgerQueueLog.save();
        return true;
      }

      let eventDataPayload: CustomerSbmSummaryTimeLineEventDataType = {};

      const customerSbmSummary: Partial<CustomerSbmSummary> = {};

      const customerSbmTransactionLedger: Partial<CustomerSbmTransactionLedger> = {
        customerId,
        eventName: event,
        customerSpenseTimelineId,
      };
      let createCustomerSbmTransactionLedger = false;

      let type: string | null = null;
      let status: string | null = null;
      let thresholdChangeStatus: ThresholdChangeStatusEnum | null = null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const eventPayload: any = eventDetails?.event;

      const eventCreationDate = (eventPayload as SpenseDecryptedDataType2)?.created_at;

      const incomingCreatedAt = this.getEventCreatedAt(eventCreationDate);

      switch (event) {
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS:
          type = (eventPayload as SpenseDecryptedDataType18)?.data?.type || null;
          status = (eventPayload as SpenseDecryptedDataType18)?.data?.status || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS && status === SpenseWebhookEventStatusEnum.PAID) {
            customerSbmSummary.billPaid = true;
            customerSbmSummary.paymentOverdue = false;
            const statusChangedDate = (eventPayload as SpenseDecryptedDataType18)?.created_at;
            customerSbmSummary.statusChangeDate = Utils.formatDate(statusChangedDate as string)?.toJSDate();
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION:
          type = (eventPayload as SpenseDecryptedDataType25)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            const usageStr = (sbmTransactionLedgerQueueLog.eventDetails?.event as SpenseDecryptedDataType25)?.data
              ?.usage;
            const usage = usageStr ? parseFloat(usageStr.replace('%', '')) : null;

            if (usage !== null) {
              eventDataPayload = {
                creditUtilization: usage,
              };
              let creditLimit = existingCustomerSbmSummary?.creditLimit ?? null;
              const transactionsEnabled = !existingCustomerSbmSummary?.transactionsEnabled ? true : undefined;
              const virtualCardActivated = !existingCustomerSbmSummary?.virtualCardActivated ? true : undefined;
              const oldUtilizationPercent = existingCustomerSbmSummary?.cardUtilization ?? null;
              const createdAt = incomingCreatedAt
                ? incomingCreatedAt
                : eventReceivedDate
                ? eventReceivedDate
                : undefined;
              let thresholdValue;

              if (!creditLimit) {
                const { minFdAmount } = this.getEffectiveLimits(createdAt);

                // Check if customer is physical card eligible from summary OR from timeline
                const isPhysicalCardEligible = await this.isCustomerPhysicalCardEligible(
                  customerId,
                  existingCustomerSbmSummary?.physicalCardEligible,
                  createdAt,
                );

                thresholdValue = isPhysicalCardEligible ? this.MIN_FD_AMOUNT_PHYSICAL_CARD : minFdAmount;

                creditLimit = (thresholdValue / 100) * 90;
                thresholdChangeStatus = ThresholdChangeStatusEnum.INCREASE;
              }

              let previousUtilization = oldUtilizationPercent;

              if (previousUtilization !== null) {
                const recentTransactionLedger = await CustomerSbmTransactionLedger.query()
                  .where(CustomerSbmTransactionLedger.queryColumn('customerId'), customerId)
                  .orderBy(CustomerSbmTransactionLedger.queryColumn('createdAt'), 'desc')
                  .first();

                const thresholdChanged =
                  existingCustomerSbmSummary?.threshold &&
                  recentTransactionLedger?.threshold !== existingCustomerSbmSummary.threshold;

                if (thresholdChanged && recentTransactionLedger && existingCustomerSbmSummary) {
                  previousUtilization =
                    recentTransactionLedger.totalUtilized / (existingCustomerSbmSummary.creditLimit / 100);
                }
              }

              const { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate } =
                await this.checkForBillPaymentStatus({
                  customerId,
                  customerSpenseTimelineId,
                });

              let transactionType: CustomerSbmTransactionTypeEnum | null = null;
              let subType: CustomerSbmTransactionSubTypeEnum | null = null;

              previousUtilization = previousUtilization ?? 0;
              let hasDpd = existingCustomerSbmSummary?.hasDpd;
              if (isRecentBillPayment) {
                if (usage >= previousUtilization) {
                  await this.handleCompleteBillPaymentUpdate({
                    customerId,
                    threshold: existingCustomerSbmSummary?.threshold ?? thresholdValue,
                    creditLimit,
                    createdAt: payBillCreatedDate ?? undefined,
                    event,
                    customerSpenseTimelineId,
                    thresholdChangeStatus,
                    previousUtilization,
                  });

                  const updatedSummary = await CustomerSbmSummary.findOneBy({ customerId });
                  existingCustomerSbmSummary = updatedSummary ?? existingCustomerSbmSummary;

                  previousUtilization = existingCustomerSbmSummary?.cardUtilization ?? 0;

                  if (usage > previousUtilization) {
                    transactionType = CustomerSbmTransactionTypeEnum.DEBIT;
                    subType = CustomerSbmTransactionSubTypeEnum.SUCCESS;
                  }
                } else if (usage < previousUtilization) {
                  transactionType = CustomerSbmTransactionTypeEnum.CREDIT;
                  subType = CustomerSbmTransactionSubTypeEnum.PAYBILL;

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
                    threshold: existingCustomerSbmSummary?.threshold ?? thresholdValue,
                    creditLimit,
                    createdAt,
                    event,
                    customerSpenseTimelineId,
                    thresholdChangeStatus,
                    previousUtilization,
                  });

                  const updatedSummary = await CustomerSbmSummary.findOneBy({ customerId });

                  existingCustomerSbmSummary = updatedSummary ?? existingCustomerSbmSummary;

                  previousUtilization = existingCustomerSbmSummary?.cardUtilization ?? 0;

                  if (usage > previousUtilization) {
                    transactionType = CustomerSbmTransactionTypeEnum.DEBIT;
                    subType = CustomerSbmTransactionSubTypeEnum.SUCCESS;
                  }
                } else if (usage < previousUtilization) {
                  // Partial payment or full payment with no new spending
                  transactionType = CustomerSbmTransactionTypeEnum.CREDIT;
                  subType = CustomerSbmTransactionSubTypeEnum.PAYBILL;
                }

                // Reset DPD flag if bill is fully paid
                if (usage === 0) {
                  hasDpd = false;
                }
              } else {
                if (usage < previousUtilization) {
                  transactionType = CustomerSbmTransactionTypeEnum.CREDIT;
                  subType = CustomerSbmTransactionSubTypeEnum.REVERSAL;
                } else if (usage > previousUtilization) {
                  transactionType = CustomerSbmTransactionTypeEnum.DEBIT;
                  subType = CustomerSbmTransactionSubTypeEnum.SUCCESS;
                }
              }

              const transactionValue =
                creditLimit && transactionType
                  ? this.calculateTransactionValue(transactionType, creditLimit, previousUtilization, usage)
                  : null;

              if (transactionType && subType && transactionValue !== null && creditLimit) {
                createCustomerSbmTransactionLedger = true;
                const { totalUtilization, totalUtilized, availableLimit, numberOfTransactions } =
                  await CustomerSpenseService.calculateCustomerLedgerSummary(customerId, {
                    type: transactionType,
                    subType: subType,
                    transactionValue,
                    creditLimit,
                  });

                Object.assign(customerSbmTransactionLedger, {
                  utilizationReceived: usage,
                  threshold: existingCustomerSbmSummary?.threshold ?? thresholdValue,
                  creditLimit,
                  totalUtilization,
                  totalUtilized,
                  availableLimit,
                  type: transactionType,
                  subType,
                  transactionValue,
                  createdAt,
                });

                Object.assign(customerSbmSummary, {
                  threshold: existingCustomerSbmSummary?.threshold ?? thresholdValue,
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
                // Update hasDpd even when no transaction is created (e.g., usage === 0 after bill payment)
                Object.assign(customerSbmSummary, { hasDpd });
              }
            }
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD:
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD:
          type = (eventPayload as SpenseDecryptedDataType31)?.data?.type || null;

          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            thresholdChangeStatus = (eventPayload as SpenseDecryptedDataType31)?.data?.value || null;
            const newThreshold = Number((eventPayload as SpenseDecryptedDataType31)?.data?.threshold) || null;

            if (newThreshold && thresholdChangeStatus) {
              const threshold = await this.getUpdatedThreshold(
                customerId,
                newThreshold,
                existingCustomerSbmSummary?.threshold ?? null,
                thresholdChangeStatus,
                customerSpenseTimelineId,
                incomingCreatedAt ?? eventReceivedDate,
              );

              if (threshold !== null) {
                const creditLimit = (threshold / 100) * 90;

                Object.assign(customerSbmSummary, {
                  threshold,
                  creditLimit,
                });
              }
            }
          }

          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS:
          type = (eventPayload as SpenseDecryptedDataType36)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.topUpsDone = true;

            customerSbmSummary.totalTopUps = existingCustomerSbmSummary?.totalTopUps
              ? existingCustomerSbmSummary?.totalTopUps + 1
              : 1;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS:
          type = (eventPayload as SpenseDecryptedDataType33)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.physicalCardActivated = true;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_ORDER:
        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_ORDER:
          type = (eventPayload as SpenseDecryptedDataType35)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.physicalCardEligible = true;
          }
          break;

        case SpenseEventNamesEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION:
          type = (eventPayload as SpenseDecryptedDataType36)?.data?.type || null;
          if (type === SpenseWebhookEventDataTypeEnum.SUCCESS) {
            customerSbmSummary.hasDpd = true;
          }
          break;
        default:
          throw 'This Event is not handled in this queue';
      }

      const timelineType = this.getSbmCustomerSummaryTimelineType(event);

      if (timelineType) {
        await CustomerSbmSummaryTimeline.validateCreate({
          customerId,
          type: timelineType,
          event,
          eventData: eventDataPayload,
          customerSpenseTimelineId,
          createdAt: incomingCreatedAt ? incomingCreatedAt : eventReceivedDate ? eventReceivedDate : undefined,
        });
      }

      for (const [key, value] of Object.entries(customerSbmSummary)) {
        if (value !== null && value !== '' && value !== undefined) {
          const existingValue = existingCustomerSbmSummary
            ? existingCustomerSbmSummary?.[key as keyof typeof existingCustomerSbmSummary]
            : undefined;

          await CustomerSummaryHistory.validateCreate({
            customerId,
            event: sbmTransactionLedgerQueueLog.event,
            key,
            oldValue: existingValue?.toString(),
            newValue: value.toString(),
            customerSpenseTimelineId,
            source: CustomerSummaryHistorySourceEnum.SBM,
            thresholdChangeStatus: thresholdChangeStatus ?? undefined,
          });
        }
      }

      if (!existingCustomerSbmSummary) {
        customerSbmSummary.customerId = customerId;
        await CustomerSbmSummary.validateCreate(customerSbmSummary);
      } else {
        await CustomerSbmSummary.validateUpdate(existingCustomerSbmSummary.id, customerSbmSummary);
      }

      // if (customerSbmSummary.threshold || customerSbmSummary.cardIssuedDate) {
      //   Event.emit('customer:create_milestone', { customerId });
      // }

      if (createCustomerSbmTransactionLedger) {
        await CustomerSbmTransactionLedger.validateCreate(customerSbmTransactionLedger);

        // await CleverTapQueue.send({
        //   customerId,
        //   step: CleverTapEventEnum.SBM_TXN_DONE,
        //   customerSbmTransactionLedgerId: newTransactionLedger.id,
        // });

        // await MixPanelQueue.send({
        //   customerId,
        //   step: MixPanelEventsEnum.SBM_TXN_DONE,
        //   customerSbmTransactionLedgerId: newTransactionLedger.id,
        // });
      }

      Object.assign(customerSpenseTimeline, {
        isSummaryProcessed: true,
      });

      await customerSpenseTimeline.save();

      Object.assign(sbmTransactionLedgerQueueLog, {
        processedAt: DateTime.now(),
        processed: true,
        error: false,
        status: SbmQueueStatusEnum.SUCCESS,
      });

      await sbmTransactionLedgerQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        {
          sbmLedgerQueueLogId: sbmTransactionLedgerQueueLog.id,
          customerSpenseTimelineId: sbmTransactionLedgerQueueLog.customerSpenseTimelineId,
        },
        error,
      );
      return false;
    }
  }

  public getSbmCustomerSummaryTimelineType(
    eventName: SpenseEventNamesEnum,
  ): CustomerSbmSummaryTimelineEnum | undefined {
    for (const [type, events] of Object.entries(SpenseWebhookEventTypeEnumMapping)) {
      if (events.includes(eventName)) {
        return type as CustomerSbmSummaryTimelineEnum;
      }
    }
    return undefined;
  }

  private async getUpdatedThreshold(
    customerId: number,
    newThreshold: number,
    existingThreshold: number | null,
    status: ThresholdChangeStatusEnum,
    customerSpenseTimelineId: number,
    eventDate?: DateTime,
  ): Promise<number | null> {
    try {
      if (typeof newThreshold !== 'number' || isNaN(newThreshold)) {
        return null;
      }

      const { minTopupAmount } = this.getEffectiveLimits(eventDate);

      let limitEnhancedRecently = false;

      const currentThresholdSpenseTimelineEvent = await CustomerSpenseTimeline.find(customerSpenseTimelineId);

      if (currentThresholdSpenseTimelineEvent) {
        // Get the actual event time from event data, fallback to timeline createdAt
        const currentThresholdEventTimeRaw =
          currentThresholdSpenseTimelineEvent.eventCreatedAt ?? currentThresholdSpenseTimelineEvent.createdAt;

        // Ensure we have a DateTime object
        const currentThresholdEventTime =
          currentThresholdEventTimeRaw instanceof DateTime
            ? currentThresholdEventTimeRaw
            : DateTime.fromJSDate(new Date(currentThresholdEventTimeRaw));

        // Look for ENHANCE_LIMIT events up to currentThreshold + 2min
        const currentThresholdPlusTwoMin = currentThresholdEventTime.plus({ minutes: 2 });

        const recentEnhanceLimitUpdate = await CustomerSpenseTimeline.query()
          .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
          .where(
            CustomerSpenseTimeline.queryColumn('eventName'),
            SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS,
          )
          .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
            SpenseWebhookEventDataTypeEnum.SUCCESS,
          ])
          .whereRaw(
            `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
              'createdAt',
            )}) <= ?`,
            [currentThresholdPlusTwoMin.toJSDate()],
          )
          .orderByRaw(
            `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
              'createdAt',
            )}) DESC`,
          )
          .first();

        if (recentEnhanceLimitUpdate) {
          const enhanceLimitEventTimeRaw =
            recentEnhanceLimitUpdate.eventCreatedAt ?? recentEnhanceLimitUpdate.createdAt;
          const enhanceLimitEventTime =
            enhanceLimitEventTimeRaw instanceof DateTime
              ? enhanceLimitEventTimeRaw
              : DateTime.fromJSDate(new Date(enhanceLimitEventTimeRaw));

          // If ENHANCE_LIMIT is AFTER currentThreshold (within 2min window), it's definitely related
          if (enhanceLimitEventTime > currentThresholdEventTime) {
            limitEnhancedRecently = true;
          } else {
            // ENHANCE_LIMIT is BEFORE currentThreshold - use count-based logic
            // Count threshold events between ENHANCE_LIMIT and current threshold
            const [{ count }] = await CustomerSpenseTimeline.query()
              .pojo<CountType>()
              .count('*')
              .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
              .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
                SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
                SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
              ])
              .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
                SpenseWebhookEventDataTypeEnum.SUCCESS,
              ])
              .whereRaw(
                `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
                  'createdAt',
                )}) >= ?`,
                [enhanceLimitEventTime.toJSDate()],
              )
              .whereRaw(
                `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
                  'createdAt',
                )}) <= ?`,
                [currentThresholdEventTime.toJSDate()],
              );

            // If count = 1 (only the current threshold event), then limitEnhancedRecently = true
            limitEnhancedRecently = count === 1;
          }
        }
      }

      const customerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });

      // Check if customer is physical card eligible from summary OR from timeline
      // This handles the case where ORDER event exists but hasn't updated summary yet
      const isPhysicalCardEligible = await this.isCustomerPhysicalCardEligible(
        customerId,
        customerSbmSummary?.physicalCardEligible,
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
    customerSpenseTimelineId,
  }: {
    customerId: number;
    customerSpenseTimelineId: number;
  }): Promise<{
    isRecentBillPayment: boolean;
    isPendingBillPayment: boolean;
    payBillCreatedDate: DateTime | null;
  }> {
    try {
      let isRecentBillPayment = false;
      let isPendingBillPayment = false;
      let payBillCreatedDate = null;

      const currentEvent = await CustomerSpenseTimeline.find(customerSpenseTimelineId);
      if (!currentEvent) {
        return { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate };
      }

      const currentEventCreatedAtRaw = currentEvent.eventCreatedAt ?? currentEvent.createdAt;
      const currentEventCreatedAt =
        currentEventCreatedAtRaw instanceof DateTime
          ? currentEventCreatedAtRaw
          : DateTime.fromJSDate(new Date(currentEventCreatedAtRaw));

      const utilizationCreatedAt = currentEventCreatedAt.toJSDate();
      const oneHourBefore = currentEventCreatedAt.minus({ hours: 1 });

      // 1. Find the latest successful, paid bill before the utilization event
      const latestSuccessfulBillPayment = await CustomerSpenseTimeline.query()
        .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
        .where(
          CustomerSpenseTimeline.queryColumn('eventName'),
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS,
        )
        .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
          SpenseWebhookEventDataTypeEnum.SUCCESS,
        ])
        .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'status' = ?`, [
          SpenseWebhookEventStatusEnum.PAID,
        ])
        .whereRaw(
          `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
            'createdAt',
          )}) <= ?`,
          [utilizationCreatedAt],
        )
        .orderByRaw(
          `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
            'createdAt',
          )}) DESC`,
        )
        .first();

      if (!latestSuccessfulBillPayment) {
        return { isRecentBillPayment, isPendingBillPayment, payBillCreatedDate };
      }

      const eventCreationDate = (latestSuccessfulBillPayment.response.event as SpenseDecryptedDataType2)?.created_at;

      const billCreatedDate = this.getEventCreatedAt(eventCreationDate);

      const latestSuccessfulBillPaymentCreatedAtRaw =
        latestSuccessfulBillPayment.eventCreatedAt ?? latestSuccessfulBillPayment.createdAt;
      const latestSuccessfulBillPaymentCreatedAt =
        latestSuccessfulBillPaymentCreatedAtRaw instanceof DateTime
          ? latestSuccessfulBillPaymentCreatedAtRaw
          : DateTime.fromJSDate(new Date(latestSuccessfulBillPaymentCreatedAtRaw));

      payBillCreatedDate = billCreatedDate ?? latestSuccessfulBillPaymentCreatedAt;

      // 2. Count if any UTILIZATION event happened between bill and current utilization
      const [{ count }] = await CustomerSpenseTimeline.query()
        .pojo<CountType>()
        .count('*')
        .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
        .where(CustomerSpenseTimeline.queryColumn('eventName'), SpenseEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION)
        .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
          SpenseWebhookEventDataTypeEnum.SUCCESS,
        ])
        .whereRaw(
          `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
            'createdAt',
          )}) <= ?`,
          [utilizationCreatedAt],
        )
        .whereRaw(
          `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
            'createdAt',
          )}) >= ?`,
          [latestSuccessfulBillPaymentCreatedAt.toJSDate()],
        );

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
    type: CustomerSbmTransactionTypeEnum,
    creditLimit: number,
    previousUtilization: number | null,
    currentUtilization: number,
  ): number {
    const factor = creditLimit / 100;

    if (type === CustomerSbmTransactionTypeEnum.CREDIT) {
      // For CREDIT (payment/reversal), if no previous utilization exists,
      // there's nothing to credit - return 0
      if (previousUtilization === null || previousUtilization === 0) {
        return 0;
      }
      const delta = Math.max(0, previousUtilization - currentUtilization);
      const transactionValue = factor * (currentUtilization === 0 ? previousUtilization : delta);
      // Ensure non-negative transaction value
      return Math.max(0, transactionValue);
    }

    // Debit case
    if (previousUtilization === null) {
      return Math.max(0, factor * currentUtilization);
    }
    // Ensure non-negative transaction value
    return Math.max(0, factor * (currentUtilization - previousUtilization));
  }

  private async handleCompleteBillPaymentUpdate({
    customerId,
    threshold,
    creditLimit,
    createdAt,
    event,
    customerSpenseTimelineId,
    thresholdChangeStatus,
    previousUtilization,
  }: {
    customerId: number;
    threshold: number | undefined;
    creditLimit: number;
    createdAt: DateTime | undefined;
    event: SpenseEventNamesEnum;
    customerSpenseTimelineId: number;
    thresholdChangeStatus: ThresholdChangeStatusEnum | null;
    previousUtilization: number;
  }): Promise<{
    customerSbmTransactionLedger: CustomerSbmTransactionLedger | null;
  }> {
    // If previousUtilization is 0, there's nothing to credit - skip creating entry
    if (previousUtilization === 0) {
      return { customerSbmTransactionLedger: null };
    }

    const existingCustomerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });

    const transactionValue = this.calculateTransactionValue(
      CustomerSbmTransactionTypeEnum.CREDIT,
      creditLimit,
      previousUtilization,
      0,
    );
    const { totalUtilization, totalUtilized, availableLimit, numberOfTransactions } =
      await CustomerSpenseService.calculateCustomerLedgerSummary(customerId, {
        type: CustomerSbmTransactionTypeEnum.CREDIT,
        subType: CustomerSbmTransactionSubTypeEnum.PAYBILL,
        transactionValue,
        creditLimit,
      });

    const customerSbmSummary: Partial<CustomerSbmSummary> = {};

    Object.assign(customerSbmSummary, {
      threshold,
      creditLimit,
      cardUtilization: totalUtilization,
      totalUtilization,
      totalUtilized,
      availableLimit,
      totalTransactionAmount: totalUtilized,
      numberOfTransactions,
    });

    if (!existingCustomerSbmSummary) {
      customerSbmSummary.customerId = customerId;
      await CustomerSbmSummary.validateCreate(customerSbmSummary);
    } else {
      await CustomerSbmSummary.validateUpdate(existingCustomerSbmSummary.id, customerSbmSummary);
    }

    for (const [key, value] of Object.entries(customerSbmSummary)) {
      if (value !== null && value !== '' && value !== undefined) {
        const existingValue = existingCustomerSbmSummary
          ? existingCustomerSbmSummary?.[key as keyof typeof existingCustomerSbmSummary]
          : undefined;

        await CustomerSummaryHistory.validateCreate({
          customerId,
          event,
          key,
          oldValue: existingValue?.toString(),
          newValue: value.toString(),
          customerSpenseTimelineId,
          source: CustomerSummaryHistorySourceEnum.SBM,
          thresholdChangeStatus: key === 'threshold' && thresholdChangeStatus ? thresholdChangeStatus : undefined,
        });
      }
    }

    const customerSbmTransactionLedger = await CustomerSbmTransactionLedger.validateCreate({
      customerId,
      utilizationReceived: 0,
      threshold,
      creditLimit,
      totalUtilization,
      totalUtilized,
      availableLimit,
      transactionValue,
      type: CustomerSbmTransactionTypeEnum.CREDIT,
      subType: CustomerSbmTransactionSubTypeEnum.PAYBILL,
      createdAt,
      eventName: event,
      isManualEntry: true,
      customerSpenseTimelineId,
    });

    return { customerSbmTransactionLedger };
  }

  /**
   * Check if customer is physical card eligible.
   * First checks summary, then falls back to checking timeline for ORDER event.
   *
   * Note: BANKING_CREDIT_CARD_ORDER event comes only once per customer lifetime.
   * Once a customer orders a physical card, they remain eligible permanently.
   *
   * Time bracket logic: ORDER event must fall within (previousThreshold + 2min) to (currentThreshold + 2min)
   * to ensure the current THRESHOLD event should apply the physical card eligibility.
   */
  private async isCustomerPhysicalCardEligible(
    customerId: number,
    summaryEligible?: boolean,
    currentEventDate?: DateTime,
  ): Promise<boolean> {
    // If already marked in summary, return true
    if (summaryEligible) {
      return true;
    }

    // If no current event date provided, can't do time bracket check
    if (!currentEventDate) {
      return false;
    }

    // Check if ORDER event exists for this customer
    const physicalCardOrderEvent = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_ORDER,
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_ORDER,
      ])
      .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
        SpenseWebhookEventDataTypeEnum.SUCCESS,
      ])
      .first();

    if (!physicalCardOrderEvent) {
      return false;
    }

    // Find the most recent THRESHOLD event before the current event
    const previousThresholdEvent = await CustomerSpenseTimeline.query()
      .where(CustomerSpenseTimeline.queryColumn('customerId'), customerId)
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
      ])
      .whereRaw(`${CustomerSpenseTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' = ?`, [
        SpenseWebhookEventDataTypeEnum.SUCCESS,
      ])
      .whereRaw(
        `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
          'createdAt',
        )}) < ?`,
        [currentEventDate.toJSDate()],
      )
      .orderByRaw(
        `COALESCE(${CustomerSpenseTimeline.queryColumn('eventCreatedAt')}, ${CustomerSpenseTimeline.queryColumn(
          'createdAt',
        )}) DESC`,
      )
      .first();

    const orderEventTimeRaw = physicalCardOrderEvent.eventCreatedAt || physicalCardOrderEvent.createdAt;
    const orderEventTime =
      orderEventTimeRaw instanceof DateTime ? orderEventTimeRaw : DateTime.fromJSDate(new Date(orderEventTimeRaw));

    // Define time bracket: (previousThreshold + 2min) to (currentThreshold + 2min)
    const currentThresholdPlusTwoMin = currentEventDate.plus({ minutes: 2 });

    // If there's a previous THRESHOLD event
    if (previousThresholdEvent) {
      const previousThresholdEventTimeRaw = previousThresholdEvent.eventCreatedAt || previousThresholdEvent.createdAt;
      const previousThresholdEventTime =
        previousThresholdEventTimeRaw instanceof DateTime
          ? previousThresholdEventTimeRaw
          : DateTime.fromJSDate(new Date(previousThresholdEventTimeRaw));
      const previousThresholdPlusTwoMin = previousThresholdEventTime.plus({ minutes: 2 });

      // ORDER must be after (previousThreshold + 2min) and before (currentThreshold + 2min)
      if (orderEventTime > previousThresholdPlusTwoMin && orderEventTime <= currentThresholdPlusTwoMin) {
        return true;
      }
    } else {
      // No previous THRESHOLD, so ORDER just needs to be before (currentThreshold + 2min)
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

export default new CustomerSbmTransactionLedgerQueue();
