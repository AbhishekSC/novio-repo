import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';

const BOOLEAN_FIELDS: string[] = [
  'virtualCardActivated',
  'physicalCardEligible',
  'physicalCardActivated',
  'cardClosed',
  'cardBlocked',
  'billPaid',
  'hasDpd',
  'billingCycleChanged',
  'transactionsEnabled',
  'domesticAtmEnabled',
  'domesticPosEnabled',
  'domesticOnlineEnabled',
  'domesticContactlessEnabled',
  'internationalAtmEnabled',
  'internationalPosEnabled',
  'internationalOnlineEnabled',
  'internationalContactlessEnabled',
  'internationalEnabled',
  'dynamicCurrencyConversion',
  'topUpsDone',
  'paymentOverdue',
];

const NON_BOOLEAN_MERGE_FIELDS: string[] = [
  'creditLimit',
  'maritalStatus',
  'referer',
  'utmSource',
  'utmCampaign',
  'age',
  'gender',
  'permanentAddress',
  'presentAddress',
  'pincode',
  'cardIssuedDate',
  'dispatchDate',
  'awb',
  'cardClosedDate',
  'statementGeneratedDate',
  'paymentDueStatus',
  'paymentDueAmount',
  'cardUtilization',
  'dpd',
  'statusChangeDate',
  'numberOfTransactions',
  'totalTransactionAmount',
  'atmTransactionAmount',
  'onlineTransactionAmount',
  'totalTopUps',
  'fdSuccessDate',
  'fdRefundDate',
  'fdCreatedDate',
  'kycInitiatedDate',
  'kycCompletedDate',
  'vkycAttempt',
  'refundCount',
  'threshold',
  'totalUtilized',
  'totalUtilization',
  'availableLimit',
  'cardLastFourDigits',
];

type DuplicateGroup = {
  customer_id: number;
  count: string;
};

export default class CustomerDcbSummaryMergeDuplicates extends BaseCommand {
  public static commandName = 'customer-summary:dcb-merge-duplicates';

  public static description =
    'Find duplicate DCB summary rows by customer_id, merge into latest row, and remove older rows';

  @flags.number({ description: 'Process a specific customer id only' })
  public customerId: number;

  @flags.boolean({ description: 'Whether to delete older duplicate rows after merging' })
  public isDeleted: boolean;

  @flags.boolean({ description: 'Whether to update the latest duplicate row after merging' })
  public isUpdated: boolean;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    let duplicateCustomers = 0;
    let updatedCustomers = 0;
    let removedRows = 0;

    try {
      const duplicateGroups = await CustomerDcbSummary.query()
        .pojo<DuplicateGroup>()
        .select(CustomerDcbSummary.queryColumn('customerId'))
        .count('* as count')
        .groupBy(CustomerDcbSummary.queryColumn('customerId'))
        .havingRaw('count(*) > 1')
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(CustomerDcbSummary.queryColumn('customerId'), this.customerId);
        })
        .orderBy(CustomerDcbSummary.queryColumn('customerId'), 'asc');

      duplicateCustomers = duplicateGroups.length;

      if (!duplicateGroups.length) {
        this.logger.info('No duplicate customer dcb summary records found');
        return;
      }

      for (const group of duplicateGroups) {
        const customerId = group.customer_id;

        try {
          const summaries = await CustomerDcbSummary.query()
            .where(CustomerDcbSummary.queryColumn('customerId'), customerId)
            .orderBy(CustomerDcbSummary.queryColumn('updatedAt'), 'desc')
            .orderBy(CustomerDcbSummary.queryColumn('createdAt'), 'desc')
            .orderBy(CustomerDcbSummary.queryColumn('id'), 'desc');

          if (summaries.length <= 1) {
            continue;
          }

          const latestSummary = summaries[0];
          const olderSummaries = summaries.slice(1);

          const mergedPayload: Record<string, unknown> = {};
          const latestRecord = latestSummary as unknown as Record<string, unknown>;

          for (const field of BOOLEAN_FIELDS) {
            const latestValue = Boolean(latestRecord[field]);
            const hasTrueInOlder = olderSummaries.some((summary) => {
              const summaryRecord = summary as unknown as Record<string, unknown>;
              return Boolean(summaryRecord[field]);
            });
            const mergedValue = latestValue || hasTrueInOlder;

            if (mergedValue !== latestValue) {
              mergedPayload[field] = mergedValue;
            }
          }

          for (const field of NON_BOOLEAN_MERGE_FIELDS) {
            const latestValue = latestRecord[field];
            if (!this.isEmpty(latestValue)) {
              continue;
            }

            const replacement = olderSummaries.find((summary) => {
              const summaryRecord = summary as unknown as Record<string, unknown>;
              return !this.isEmpty(summaryRecord[field]);
            });

            const replacementRecord = replacement as unknown as Record<string, unknown> | undefined;
            const replacementValue = replacementRecord?.[field];
            if (!this.isEmpty(replacementValue)) {
              mergedPayload[field] = replacementValue;
            }
          }

          const olderSummaryIds = olderSummaries.map((summary) => summary.id);

          if (Object.keys(mergedPayload).length && this.isUpdated) {
            await CustomerDcbSummary.validateUpdate(latestSummary.id, mergedPayload as Partial<CustomerDcbSummary>);
            updatedCustomers += 1;
          }
          if (this.isDeleted) {
            await CustomerDcbSummary.query().whereIn(CustomerDcbSummary.queryColumn('id'), olderSummaryIds).delete();
            removedRows += olderSummaryIds.length;
          }

          this.logger.info(
            `Merged customerId=${customerId}. Kept latestId=${latestSummary.id}, removedIds=${olderSummaryIds.join(
              ',',
            )}`,
          );
        } catch (error) {
          this.logger.error(`Failed to merge duplicate summaries for customerId=${customerId}`);
          this.logger.error((error as Error)?.message || String(error));
        }
      }
    } catch (error) {
      this.logger.error((error as Error)?.message || String(error));
    }

    this.logger.info(
      `SUMMARY: duplicateCustomers=${duplicateCustomers}, updatedCustomers=${updatedCustomers}, removedRows=${removedRows}`,
    );

    this.logger.info('PROCESS STOPPED!!!');
  }

  private isEmpty(value: unknown): boolean {
    if (value === null || value === undefined) {
      return true;
    }

    if (typeof value === 'string') {
      return value.trim().length === 0;
    }

    return false;
  }
}
