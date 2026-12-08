import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { PanVerificationSourceEnum } from 'Contracts/enums/Customer';
import { DateTime } from 'luxon';

export default class CustomerPanDobUpdateFromBureauReport extends BaseCommand {
  public static commandName = 'customer:pan-dob-update';

  public static description =
    'Update PAN and birth date in customers from bureau reports for customers with BUREAU type and missing PAN or birth date';

  public static settings = {
    loadApp: true,
  };

  @flags.number({ description: 'Batch size for processing customers' })
  public batchSize: number;

  @flags.numArray({ description: 'Specific customer IDs to process (comma separated)' })
  public customerIds: number[];

  public async run(): Promise<void> {
    this.logger.info(`Process started`);

    const batchSize = this.batchSize || 500;

    const [{ count: totalCount }] = await Customer.query()
      .pojo<{ count: number }>()
      .count('*')
      .where(Customer.queryColumn('bureauReportType'), BureauReportTypeEnum.BUREAU)
      .where((query) => {
        query.whereNull(Customer.queryColumn('pan')).orWhereNull(Customer.queryColumn('birthDate'));
      })
      .if(this.customerIds && this.customerIds.length > 0, (query) => {
        query.whereIn(Customer.queryColumn('id'), this.customerIds);
      });

    this.logger.info(`Total eligible customers to process: ${totalCount}`);

    if (totalCount === 0) {
      return;
    }

    let failedCount = 0;

    const loopSize = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const customerData = await Customer.query()
        .pojo<{
          customerId: number;
          pan: string | null;
          birthDate: DateTime | null;
          bureauReportPan: string | null;
          bureauReportBirthDate: string | null;
        }>()
        .select([
          `${Customer.queryColumn('id')} AS customerId`,
          Customer.queryColumn('pan'),
          `${Customer.queryColumn('birthDate')} AS birthDate`,
          Database.raw(`${BureauReport.queryColumn('report')}->>'unmaskedPan' AS "bureauReportPan"`),
          Database.raw(`${BureauReport.queryColumn('report')}->>'birthDate' AS "bureauReportBirthDate"`),
        ])
        .leftJoin(BureauReport.table, BureauReport.queryColumn('customerId'), Customer.queryColumn('id'))
        .where(Customer.queryColumn('bureauReportType'), BureauReportTypeEnum.BUREAU)
        .where((query) => {
          query.whereNull(Customer.queryColumn('pan')).orWhereNull(Customer.queryColumn('birthDate'));
        })
        .if(this.customerIds && this.customerIds.length > 0, (query) => {
          query.whereIn(Customer.queryColumn('id'), this.customerIds);
        })
        .orderBy(Customer.queryColumn('createdAt'), 'asc')
        .limit(batchSize);

      const failedCustomers: { customerId: number; error: string }[] = [];

      for (const [index, data] of customerData.entries()) {
        const shouldUpdatePan = !data.pan && !!data.bureauReportPan;
        const shouldUpdateBirthDate = !data.birthDate && !!data.bureauReportBirthDate;

        try {
          if (shouldUpdatePan || shouldUpdateBirthDate) {
            await Customer.validateUpdate(data.customerId, {
              ...(shouldUpdatePan ? { pan: data.bureauReportPan as string } : {}),
              ...(shouldUpdateBirthDate
                ? { birthDate: DateTime.fromFormat(data.bureauReportBirthDate as string, 'yyyy-MM-dd') }
                : {}),
              panVerificationSource: PanVerificationSourceEnum.BUREAU,
            });
          }
        } catch (error) {
          failedCount++;
          failedCustomers.push({
            customerId: data.customerId,
            error: error instanceof Error ? error.message : String(error),
          });
        }

        this.logger.logUpdate(`Processing: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }

      // Log errors after batch completes so they don't get overwritten
      if (failedCustomers.length > 0) {
        this.logger.log(''); // New line after progress bar
        for (const { customerId, error } of failedCustomers) {
          this.logger.error(`Customer ID ${customerId}: ${error}`);
        }
      }
    }

    this.logger.info(`Failed Count: ${failedCount}`);

    this.logger.info('Process completed.');
  }
}
