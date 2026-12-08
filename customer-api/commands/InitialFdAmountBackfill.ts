import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import { DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

const THRESHOLD_SUCCESS_MESSAGE = 'Threshold fetched successfully';
const EVENT_BATCH_SIZE = 2000;

export default class InitialFdAmountBackfill extends BaseCommand {
  public static commandName = 'backfill:initial-fd-amount';

  public static description = 'Backfill initialFdAmount in meta for SBM and DCB customer details';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Lender to backfill: sbm, dcb, iob. If not provided, both are backfilled' })
  public lender: string;

  @flags.string({ description: 'provide a start date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'provide a end date (yyyy-MM-dd)' })
  public to: string;

  public async run(): Promise<void> {
    const lender = this.lender;

    if (!lender) {
      throw new Error('Lender is required, Please provide a lender to backfill: sbm, dcb, iob');
    }

    const fromDate = this.from
      ? DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
      : DateTime.now().minus({ days: 7 }).startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

    const toDate = this.to
      ? DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
      : DateTime.now().endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

    if (lender === 'sbm') {
      await this.backfillSbm(fromDate, toDate);
    }
    if (lender === 'dcb') {
      await this.backfillDcb(fromDate, toDate);
    }
    if (lender === 'iob') {
      await this.backfillIob(fromDate, toDate);
    }
    this.logger.info('Backfill completed successfully');
  }

  private async backfillSbm(fromDate: string, toDate: string): Promise<void> {
    this.logger.info('[SBM] Fetching initial threshold data...');

    const sbmThresholdQuery = CustomerSpenseTimeline.query()
      .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
        SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
      ])
      .andWhereRaw(`${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'message' = ?`, [
        THRESHOLD_SUCCESS_MESSAGE,
      ])
      .andWhereRaw(`${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'threshold' IS NOT NULL`)
      .whereBetween(CustomerSpenseTimeline.queryColumn('createdAt'), [fromDate, toDate]);

    const [{ count }] = await sbmThresholdQuery.pojo<CountType>().count('*');
    this.logger.info(`[SBM] Found ${count} threshold events`);

    const totalEvents = Number(count);
    const loopSize = Math.ceil(totalEvents / EVENT_BATCH_SIZE);
    const seenCustomerIds = new Set<number>();
    const skippedCustomerIds = new Set<number>();
    let processed = 0;

    for (let index = 0; index < loopSize; index++) {
      const timelines = await CustomerSpenseTimeline.query()
        .whereIn(CustomerSpenseTimeline.queryColumn('eventName'), [
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ])
        .andWhereRaw(`${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'message' = ?`, [
          THRESHOLD_SUCCESS_MESSAGE,
        ])
        .andWhereRaw(`${CustomerSpenseTimeline.queryColumn('response')}->'event'->'data'->>'threshold' IS NOT NULL`)
        .whereBetween(CustomerSpenseTimeline.queryColumn('createdAt'), [fromDate, toDate])
        .orderBy(CustomerSpenseTimeline.queryColumn('createdAt'), 'asc')
        .offset(index * EVENT_BATCH_SIZE)
        .limit(EVENT_BATCH_SIZE);

      for (const timeline of timelines) {
        const customerId = timeline.customerId;

        if (seenCustomerIds.has(customerId) || skippedCustomerIds.has(customerId)) {
          continue;
        }

        seenCustomerIds.add(customerId);

        const threshold = (
          timeline.response as { event?: { data?: { threshold?: string | number | null } } } | undefined
        )?.event?.data?.threshold;
        if (threshold === undefined || threshold === null || String(threshold).trim() === '') {
          skippedCustomerIds.add(customerId);
          continue;
        }

        const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ customerId });
        if (!sbmCustomerDetail || sbmCustomerDetail.meta?.initialFdAmount) {
          skippedCustomerIds.add(customerId);
          continue;
        }

        await SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, {
          meta: Object.assign({}, sbmCustomerDetail.meta, { initialFdAmount: String(threshold) }),
        });

        processed += 1;
        this.logger.logUpdate(`[SBM] PROGRESS: ${Utils.getProgressBar(processed, totalEvents)}`);
      }
    }

    this.logger.info(`[SBM] Backfill done: ${processed} records updated, ${skippedCustomerIds.size} records skipped`);
  }

  private async backfillDcb(fromDate: string, toDate: string): Promise<void> {
    this.logger.info('[DCB] Fetching initial threshold data...');

    const dcbThresholdQuery = DcbTimeline.query()
      .whereIn(DcbTimeline.queryColumn('eventName'), [DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD])
      .andWhereRaw(`${DcbTimeline.queryColumn('response')}->'event'->'data'->>'message' = ?`, [
        THRESHOLD_SUCCESS_MESSAGE,
      ])
      .andWhereRaw(`${DcbTimeline.queryColumn('response')}->'event'->'data'->>'threshold' IS NOT NULL`)
      .whereBetween(DcbTimeline.queryColumn('createdAt'), [fromDate, toDate]);

    const [{ count }] = await dcbThresholdQuery.pojo<CountType>().count('*');
    this.logger.info(`[DCB] Found ${count} threshold events`);

    const totalEvents = Number(count);
    const loopSize = Math.ceil(totalEvents / EVENT_BATCH_SIZE);
    const seenCustomerIds = new Set<number>();
    const skippedCustomerIds = new Set<number>();
    let processed = 0;

    for (let index = 0; index < loopSize; index++) {
      const timelines = await DcbTimeline.query()
        .whereIn(DcbTimeline.queryColumn('eventName'), [DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD])
        .andWhereRaw(`${DcbTimeline.queryColumn('response')}->'event'->'data'->>'message' = ?`, [
          THRESHOLD_SUCCESS_MESSAGE,
        ])
        .andWhereRaw(`${DcbTimeline.queryColumn('response')}->'event'->'data'->>'threshold' IS NOT NULL`)
        .whereBetween(DcbTimeline.queryColumn('createdAt'), [fromDate, toDate])
        .orderBy(DcbTimeline.queryColumn('createdAt'), 'asc')
        .offset(index * EVENT_BATCH_SIZE)
        .limit(EVENT_BATCH_SIZE);

      for (const timeline of timelines) {
        const customerId = timeline.customerId;

        if (seenCustomerIds.has(customerId) || skippedCustomerIds.has(customerId)) {
          continue;
        }

        seenCustomerIds.add(customerId);

        const threshold = (
          timeline.response as { event?: { data?: { threshold?: string | number | null } } } | undefined
        )?.event?.data?.threshold;
        if (threshold === undefined || threshold === null || String(threshold).trim() === '') {
          skippedCustomerIds.add(customerId);
          continue;
        }

        const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId });
        if (!dcbCustomerDetail || dcbCustomerDetail.meta?.initialFdAmount) {
          skippedCustomerIds.add(customerId);
          continue;
        }

        await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, {
          meta: Object.assign({}, dcbCustomerDetail.meta, { initialFdAmount: String(threshold) }),
        });

        processed += 1;
        this.logger.logUpdate(`[DCB] PROGRESS: ${Utils.getProgressBar(processed, totalEvents)}`);
      }
    }

    this.logger.info(`[DCB] Backfill done: ${processed} records updated, ${skippedCustomerIds.size} records skipped`);
  }

  private async backfillIob(fromDate: string, toDate: string): Promise<void> {
    this.logger.info('[IOB] Fetching customer details with fdAmount...');

    const baseQuery = IobCustomerDetail.query()
      .whereRaw(`meta->>'fdAmount' IS NOT NULL`)
      .whereRaw(`meta->>'initialFdAmount' IS NULL`)
      .whereBetween(IobCustomerDetail.queryColumn('createdAt'), [fromDate, toDate]);

    const [{ count }] = await baseQuery.clone().pojo<CountType>().count('*');
    this.logger.info(`[IOB] Found ${count} records to backfill`);

    const totalRecords = Number(count);
    const batchSize = EVENT_BATCH_SIZE;
    const loopSize = Math.ceil(totalRecords / batchSize);
    let processed = 0;

    for (let index = 0; index < loopSize; index++) {
      const iobCustomerDetails = await baseQuery
        .clone()
        .orderBy(IobCustomerDetail.queryColumn('createdAt'), 'asc')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const iobCustomerDetail of iobCustomerDetails) {
        const fdAmount = iobCustomerDetail.meta?.fdAmount;
        if (fdAmount === undefined || fdAmount === null) {
          continue;
        }

        await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
          meta: Object.assign({}, iobCustomerDetail.meta, { initialFdAmount: String(fdAmount) }),
        });

        try {
          const iobCustomerDetailsNovio = await IobCustomerDetailsNovio.findOneBy({
            customerId: iobCustomerDetail.customerId,
          });
          if (iobCustomerDetailsNovio) {
            await IobCustomerDetailsNovio.updateOneBy(
              { customerId: iobCustomerDetail.customerId },
              { meta: Object.assign({}, iobCustomerDetailsNovio.meta, { initialFdAmount: String(fdAmount) }) },
            );
          }
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_META,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerDetail.customerId },
          });
        }

        processed += 1;
        this.logger.logUpdate(`[IOB] PROGRESS: ${Utils.getProgressBar(processed, totalRecords)}`);
      }
    }

    this.logger.info(`[IOB] Backfill done: ${processed} records updated`);
  }
}
