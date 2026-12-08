import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import BureauReportPdfGenerateQueue from 'App/Queues/BureauReportPdfGenerateQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';

type GetDataType = {
  customerId: number;
  mobile: number;
  fullName: string;
  pan: string;
};

export type OptionsType = {
  batchSize?: number;
  lastCustomerId?: number;
  countOnly?: boolean;
};

export default class BureauReportPdfGenerate extends BaseCommand {
  public static commandName = 'bureau:pdf-generate';

  public static description =
    'Generate bureau report PDFs for customers with isBureauReportPdfGenerated = false or for specific customer IDs';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.number({ description: 'Manually change the batch size of records to process' })
  public batchSize: number;

  @flags.numArray({ description: 'List of customer IDs to generate PDFs for' })
  public customerIds: number[];

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED - Bureau Report PDF Generation!!!');

    const batchSize = this.batchSize ?? 100;
    const [{ count }] = (await this.getData({ countOnly: true })) as CountType[];

    if (!count) {
      this.logger.log('No customers found for PDF generation.\nExiting the process...');
      process.exit();
    }

    this.logger.info(`${count} customers found for PDF generation`);

    let processedCount = 0;
    let successCount = 0;
    let errorCount = 0;
    let lastCustomerId = 0;

    while (processedCount < count) {
      const data = (await this.getData({ lastCustomerId, batchSize })) as GetDataType[];

      if (data.length === 0) {
        break;
      }

      for (const item of data) {
        try {
          await BureauReportPdfGenerateQueue.send({
            customerId: item.customerId,
            payload: { mobile: item.mobile, fullName: item.fullName, pan: item.pan },
          });
          successCount++;
          this.logger.logUpdate(
            `PROGRESS: ${Utils.getProgressBar(
              processedCount + 1,
              count,
            )} | Queued: ${successCount} | Errors: ${errorCount}`,
          );
        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : String(error);
          const validationMessages =
            error && typeof error === 'object' && 'messages' in error ? JSON.stringify(error.messages) : '';
          this.logger.error(
            `Error queuing PDF generation for customer ${item.customerId}: ${errorMessage}${
              validationMessages ? ` | Validation errors: ${validationMessages}` : ''
            }`,
          );
        }
        processedCount++;
        lastCustomerId = item.customerId;
      }
    }

    this.logger.info(`\nProcess Completed. Total: ${processedCount}, Queued: ${successCount}, Errors: ${errorCount}`);
    process.exit();
  }

  private async getData(options: OptionsType): Promise<CountType[] | GetDataType[]> {
    const baseQuery = Customer.query()
      .innerJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
      .where(Customer.queryColumn('isBureauReportPdfGenerated'), false)
      .andWhere(Customer.queryColumn('bureauReportType'), BureauReportTypeEnum.BUREAU)
      .if(this.customerIds && this.customerIds.length > 0, (ifQuery) => {
        ifQuery.whereIn(Customer.queryColumn('id'), this.customerIds);
      });

    if (options?.countOnly) {
      return baseQuery.pojo<CountType>().countDistinct(Customer.queryColumn('id'), 'count');
    }

    return baseQuery
      .pojo<GetDataType>()
      .select([
        `${Customer.queryColumn('id')} AS customerId`,
        `${Mobile.queryColumn('mobile')} AS mobile`,
        `${Customer.queryColumn('fullName')} AS fullName`,
        `${Customer.queryColumn('pan')} AS pan`,
      ])
      .where(Customer.queryColumn('id'), '>', options.lastCustomerId || 0)
      .groupBy(Customer.queryColumn('id'), Mobile.queryColumn('mobile'))
      .orderBy(Customer.queryColumn('id'), 'asc')
      .limit(options.batchSize || 100);
  }
}
