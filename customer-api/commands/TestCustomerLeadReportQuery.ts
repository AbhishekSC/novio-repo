import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import AdminReportDownloadQueue from 'App/Queues/AdminReportDownloadQueue';
import { LeadReportDateFilterTypeEnum } from 'Contracts/enums/AdminReport';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class TestCustomerLeadReportQuery extends BaseCommand {
  public static commandName = 'test:customer-lead-report-query';

  public static description =
    'Run the customer lead report query directly (no CSV generation) and print row counts and timing, to verify the query on prod';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Start date (inclusive), e.g. "2026-08-01 00:00:00"' })
  public fromDate: string;

  @flags.string({ description: 'End date (inclusive), e.g. "2026-08-31 23:59:59"' })
  public toDate: string;

  @flags.string({
    description: 'Lender to filter by: SBM, DCB_NOVIO, YES_NOVIO, IOB_NOVIO. Omit to query all lenders.',
  })
  public lender: string;

  @flags.string({ description: 'Filter by customer code' })
  public customerCode: string;

  @flags.number({ description: 'Filter by customer mobile number' })
  public customerMobileNumber: number;

  @flags.string({
    description: 'Date filter type (default: lead creation date)',
  })
  public dateFilterType: string;

  @flags.number({ description: 'Rows per page for the data fetch (default: 1000)' })
  public limit: number;

  @flags.number({ description: 'Offset for the data fetch when not using --full (default: 0)' })
  public offset: number;

  @flags.boolean({ description: 'Loop through every page like the real report and print cumulative timing' })
  public full: boolean;

  @flags.boolean({ description: 'Skip the COUNT query and only run the data fetch' })
  public skipCount: boolean;

  public async run(): Promise<void> {
    const SUPPORTED_LENDERS = [LenderEnum.SBM, LenderEnum.DCB_NOVIO, LenderEnum.YES_NOVIO, LenderEnum.IOB_NOVIO];

    if (!this.fromDate || !this.toDate) {
      this.logger.error('Both --from-date and --to-date are required.');
      process.exit(1);
    }

    if (this.lender && !SUPPORTED_LENDERS.includes(this.lender as LenderEnum)) {
      this.logger.error(`Invalid --lender "${this.lender}". Supported values: ${SUPPORTED_LENDERS.join(', ')}`);
      process.exit(1);
    }

    if (
      this.dateFilterType &&
      !Object.values(LeadReportDateFilterTypeEnum).includes(this.dateFilterType as LeadReportDateFilterTypeEnum)
    ) {
      this.logger.error(
        `Invalid --date-filter-type "${this.dateFilterType}". Supported values: ${Object.values(
          LeadReportDateFilterTypeEnum,
        ).join(', ')}`,
      );
      process.exit(1);
    }

    const queryData = {
      fromDate: this.fromDate,
      toDate: this.toDate,
      lender: this.lender as LenderEnum | undefined,
      customerCode: this.customerCode,
      customerMobileNumber: this.customerMobileNumber,
      dateFilterType: this.dateFilterType as LeadReportDateFilterTypeEnum | undefined,
    };

    this.logger.info(`Query params: ${JSON.stringify(queryData)}`);

    let totalCount = 0;
    if (!this.skipCount) {
      const countStart = process.hrtime.bigint();
      const [{ count }] = await AdminReportDownloadQueue.fetchCustomerLeadReportData(queryData, { countOnly: true });
      const countDurationMs = Number(process.hrtime.bigint() - countStart) / 1e6;
      totalCount = count;
      this.logger.info(`COUNT query: ${count} rows in ${countDurationMs.toFixed(1)}ms`);
    }

    const batchSize = this.limit ?? 1000;

    if (!this.full) {
      const offset = this.offset ?? 0;
      const start = process.hrtime.bigint();
      const rows = await AdminReportDownloadQueue.fetchCustomerLeadReportData(queryData, {
        offset,
        limit: batchSize,
      });
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

      this.logger.info(
        `DATA query: fetched ${rows.length} rows (offset=${offset}, limit=${batchSize}) in ${durationMs.toFixed(1)}ms`,
      );
      if (rows.length) {
        this.logger.info(`Sample row:\n${JSON.stringify(rows[0], null, 2)}`);
      }
      process.exit(0);
    }

    if (this.skipCount) {
      this.logger.error('--full requires the COUNT query to know how many batches to run; remove --skip-count.');
      process.exit(1);
    }

    if (!totalCount) {
      this.logger.info('Nothing to fetch (count is 0), skipping full pagination loop.');
      process.exit(0);
    }

    const loopSize = Math.ceil(totalCount / batchSize);
    let fetchedRows = 0;
    const overallStart = process.hrtime.bigint();

    for (let index = 0; index < loopSize; index++) {
      const batchStart = process.hrtime.bigint();
      const rows = await AdminReportDownloadQueue.fetchCustomerLeadReportData(queryData, {
        offset: index * batchSize,
        limit: batchSize,
      });
      const batchDurationMs = Number(process.hrtime.bigint() - batchStart) / 1e6;
      fetchedRows += rows.length;
      this.logger.info(
        `Batch ${index + 1}/${loopSize}: ${rows.length} rows in ${batchDurationMs.toFixed(
          1,
        )}ms (cumulative: ${fetchedRows}/${totalCount})`,
      );
    }

    const overallDurationMs = Number(process.hrtime.bigint() - overallStart) / 1e6;
    this.logger.success(
      `DONE: fetched ${fetchedRows} rows across ${loopSize} batches in ${overallDurationMs.toFixed(1)}ms (avg ${(
        overallDurationMs / loopSize
      ).toFixed(1)}ms/batch)`,
    );
    process.exit(0);
  }
}
