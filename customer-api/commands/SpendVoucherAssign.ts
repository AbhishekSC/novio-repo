import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SpendVoucherService from 'App/Services/SpendVoucherService';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DateTime } from 'luxon';

type SpendVoucherEligibleCustomerType = {
  customerId: number;
  cardIssuedDate: DateTime | string | Date | null;
  fdAmount: number;
  lender: LenderEnum;
};

type SpendVoucherEligibleCustomerRowType = {
  customerId: number;
  cardIssuedDate: string | Date | null;
  fdAmount: string | number;
  lender: LenderEnum;
};

export default class SpendVoucherAssign extends BaseCommand {
  public static commandName = 'spend-voucher:assign';

  public static description = 'Assign spend vouchers to eligible secured card customers';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Start date in yyyy-MM-dd format' })
  public startDate: string;

  @flags.string({ description: 'End date in yyyy-MM-dd format' })
  public endDate: string;

  @flags.number({ description: 'Batch size for candidate collection and assignment' })
  public batchSize: number;

  @flags.number({ description: 'Run assignment for a specific customer ID' })
  public customerId: number;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    try {
      const dateRange = this.getDateRange();
      const batchSize = this.batchSize ?? 500;

      const totalEligibleCustomers = await this.getEligibleCustomerCount({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });

      this.logger.info(`Total eligible customers found: ${totalEligibleCustomers}`);

      if (!totalEligibleCustomers) {
        this.logger.info('No eligible customers found for spend voucher assignment');
        return;
      }

      let successCount = 0;
      let failureCount = 0;
      let processedCount = 0;
      const failedCustomerIds = new Set<number>();

      let hasMore = true;
      // Always fetch from offset 0 — the whereNotExists clause removes assigned customers from
      // subsequent queries, so the result set shrinks naturally without needing to advance the offset.
      while (hasMore) {
        const customerBatch = await this.getEligibleCustomersBatch({
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
          limit: batchSize,
          offset: 0,
          excludeCustomerIds: [...failedCustomerIds],
        });

        if (!customerBatch.length) {
          hasMore = false;
          break;
        }

        for (const customer of customerBatch) {
          try {
            await SpendVoucherService.assignSpendVoucherToCardIssuedCustomer({
              customerId: customer.customerId,
              cardIssuedDate: customer.cardIssuedDate,
              fdAmount: customer.fdAmount,
              lender: customer.lender,
            });

            successCount++;
            this.logger.info(
              `Assigned spend voucher for customerId ${customer.customerId} via lender ${customer.lender}`,
            );
          } catch (error) {
            failureCount++;
            failedCustomerIds.add(customer.customerId);
            const errorMessage = Utils.getErrorDetails(error);
            this.logger.error(`Failed for customerId ${customer.customerId}: ${errorMessage}`);
          }

          processedCount++;
          this.logger.logUpdate(`Processed ${Utils.getProgressBar(processedCount, totalEligibleCustomers)}`);
        }
      }

      this.logger.info(`Successful voucher assignments: ${successCount}`);
      this.logger.info(`Failed voucher assignments: ${failureCount}`);
    } catch (error) {
      this.logger.error(`Error in spend-voucher:assign: ${Utils.getErrorDetails(error)}`);
      process.exitCode = 1;
    } finally {
      this.logger.info('PROCESS STOPPED');
    }
  }

  private getDateRange(): { startDate?: string; endDate?: string } {
    if (this.customerId && !this.startDate && !this.endDate) {
      return {
        startDate: undefined,
        endDate: undefined,
      };
    }

    if (!this.startDate || !this.endDate) {
      throw new Error('Both --startDate and --endDate are required when --customer-id is not provided');
    }

    const parsedStartDate = DateTime.fromFormat(this.startDate, 'yyyy-MM-dd');
    const parsedEndDate = DateTime.fromFormat(this.endDate, 'yyyy-MM-dd');

    if (!parsedStartDate.isValid || !parsedEndDate.isValid) {
      throw new Error('startDate and endDate must be in yyyy-MM-dd format');
    }

    return {
      startDate: parsedStartDate.startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
      endDate: parsedEndDate.endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
    };
  }

  private async getEligibleCustomerCount({
    startDate,
    endDate,
  }: {
    startDate?: string;
    endDate?: string;
  }): Promise<number> {
    const eligibleCustomersQuery = this.buildEligibleCustomersQuery({
      startDate,
      endDate,
      customerId: this.customerId,
    });

    const countResult = await Database.from(eligibleCustomersQuery.as('eligible_customers'))
      .count('* as count')
      .first();

    return Number(countResult?.count ?? 0);
  }

  private async getEligibleCustomersBatch({
    startDate,
    endDate,
    limit,
    offset,
    excludeCustomerIds,
  }: {
    startDate?: string;
    endDate?: string;
    limit: number;
    offset: number;
    excludeCustomerIds?: number[];
  }): Promise<SpendVoucherEligibleCustomerType[]> {
    const result = await this.buildEligibleCustomersQuery({
      startDate,
      endDate,
      customerId: this.customerId,
      excludeCustomerIds,
    })
      .limit(limit)
      .offset(offset);

    return (result as SpendVoucherEligibleCustomerRowType[]).map((row) => ({
      customerId: Number(row.customerId),
      cardIssuedDate: row.cardIssuedDate,
      fdAmount: Number(row.fdAmount),
      lender: row.lender,
    }));
  }

  private buildEligibleCustomersQuery({
    startDate,
    endDate,
    customerId,
    excludeCustomerIds,
  }: {
    startDate?: string;
    endDate?: string;
    customerId?: number;
    excludeCustomerIds?: number[];
  }): ReturnType<typeof Database.query> {
    const sbmCandidatesQuery = this.buildSbmCandidateQuery({ startDate, endDate, customerId });
    const dcbCandidatesQuery = this.buildDcbCandidateQuery({ startDate, endDate, customerId });
    const iobCandidatesQuery = this.buildIobCandidateQuery({ startDate, endDate, customerId });

    const candidateRowsQuery = sbmCandidatesQuery.unionAll([dcbCandidatesQuery, iobCandidatesQuery], true);

    const dedupedRowsQuery = Database.from(candidateRowsQuery.as('candidate_rows'))
      .select(
        'candidate_rows.customerId',
        'candidate_rows.cardIssuedDate',
        'candidate_rows.fdAmount',
        'candidate_rows.lender',
      )
      .select(
        Database.raw(
          'ROW_NUMBER() OVER (PARTITION BY "candidate_rows"."customerId" ORDER BY "candidate_rows".priority ASC, "candidate_rows"."cardIssuedDate" DESC NULLS LAST) AS row_num',
        ),
      );

    return Database.from(dedupedRowsQuery.as('deduped_rows'))
      .select('deduped_rows.customerId', 'deduped_rows.cardIssuedDate', 'deduped_rows.fdAmount', 'deduped_rows.lender')
      .where('deduped_rows.row_num', 1)
      .whereNotExists(
        Database.from(`${CustomerSpendVoucher.table} as spend_voucher`)
          .select(Database.raw('1'))
          .whereRaw('spend_voucher.customer_id = "deduped_rows"."customerId"'),
      )
      .if(excludeCustomerIds?.length, (query) => query.whereNotIn('deduped_rows.customerId', excludeCustomerIds ?? []))
      .orderBy('deduped_rows.customerId', 'asc');
  }

  private buildSbmCandidateQuery({
    startDate,
    endDate,
    customerId,
  }: {
    startDate?: string;
    endDate?: string;
    customerId?: number;
  }): ReturnType<typeof Database.query> {
    const query = Database.from(`${SbmCustomerDetail.table} as sbm`)
      .select(
        Database.raw('sbm.customer_id AS "customerId"'),
        Database.raw('sbm.card_issued_date AS "cardIssuedDate"'),
        Database.raw('COALESCE(sbm.credit_card_threshold, 0)::numeric AS "fdAmount"'),
        Database.raw('?::text AS lender', [LenderEnum.SBM]),
        Database.raw('1 AS priority'),
      )
      .where('sbm.card_issued', true)
      .whereNotNull('sbm.card_issued_date')
      .if(customerId, (query) => query.where('sbm.customer_id', customerId as number));

    if (startDate && endDate) {
      query.whereBetween('sbm.card_issued_date', [startDate, endDate]);
    }

    return query;
  }

  private buildDcbCandidateQuery({
    startDate,
    endDate,
    customerId,
  }: {
    startDate?: string;
    endDate?: string;
    customerId?: number;
  }): ReturnType<typeof Database.query> {
    const query = Database.from(`${DcbCustomerDetail.table} as dcb`)
      .select(
        Database.raw('dcb.customer_id AS "customerId"'),
        Database.raw('dcb.card_issued_date AS "cardIssuedDate"'),
        Database.raw('COALESCE(dcb.credit_card_threshold, 0)::numeric AS "fdAmount"'),
        Database.raw('?::text AS lender', [LenderEnum.DCB_NOVIO]),
        Database.raw('2 AS priority'),
      )
      .where('dcb.card_issued', true)
      .whereNotNull('dcb.card_issued_date')
      .if(customerId, (query) => query.where('dcb.customer_id', customerId as number));

    if (startDate && endDate) {
      query.whereBetween('dcb.card_issued_date', [startDate, endDate]);
    }

    return query;
  }

  private buildIobCandidateQuery({
    startDate,
    endDate,
    customerId,
  }: {
    startDate?: string;
    endDate?: string;
    customerId?: number;
  }): ReturnType<typeof Database.query> {
    const query = Database.from(`${IobCustomerDetailsNovio.table} as iob`)
      .select(
        Database.raw('iob.customer_id AS "customerId"'),
        Database.raw('iob.card_issued_date AS "cardIssuedDate"'),
        Database.raw('COALESCE(iob.fd_amount, 0)::numeric AS "fdAmount"'),
        Database.raw('?::text AS lender', [LenderEnum.IOB_NOVIO]),
        Database.raw('3 AS priority'),
      )
      .where('iob.card_issued', true)
      .whereNotNull('iob.card_issued_date')
      .if(customerId, (query) => query.where('iob.customer_id', customerId as number));

    if (startDate && endDate) {
      query.whereBetween('iob.card_issued_date', [startDate, endDate]);
    }

    return query;
  }
}
