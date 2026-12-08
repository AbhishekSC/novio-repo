import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobQueue from 'App/Queues/IobQueue';
import Utils from 'App/Utils/Utils';
import { CustomerTypeEnum, IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CountType } from 'Contracts/types/Core';

export default class IobEtbCustomerProcess extends BaseCommand {
  public static commandName = 'iob:etb-customer-process';

  public static description = 'Submit etb customers to IOB for processing';

  @flags.number({ description: 'Process only a specific IOB customer detail id' })
  public iobCustomerDetailId: number;

  @flags.string({ description: 'From date (YYYY-MM-DD)' })
  public from: string;

  @flags.string({ description: 'To date (YYYY-MM-DD)' })
  public to: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('IOB ETB Customer Process - STARTED!!!');

    const [{ count }] = await this.baseQuery().pojo<CountType>().count('*');

    this.logger.info(`Total lead to process: ${count}`);

    if (count === 0) {
      this.logger.info('No lead to process');
      return;
    }

    let processedCount = 0;

    const iobCustomerDetails = await this.baseQuery()
      .pojo<{ id: number; customerId: number }>()
      .select({ id: 'id', customerId: 'customer_id' });

    for (const [entry, iobCustomerDetail] of iobCustomerDetails.entries()) {
      try {
        await IobQueue.send({
          customerId: iobCustomerDetail.customerId,
          iobCustomerDetailId: iobCustomerDetail.id,
          step: IobQueueLogStepEnum.PROCESS_ETB_CUSTOMER,
        });
        processedCount++;
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(entry + 1, count)}`);
      } catch (error) {
        this.logger.error(`Failed to queue IobCustomerDetail ID: ${iobCustomerDetail.id} - ${error.message}`);
      }
    }

    this.logger.info(`IOB ETB Customer Process - COMPLETED!!! Processed: ${processedCount}/${count}`);
  }

  private baseQuery(): ModelQueryBuilderContract<typeof IobCustomerDetail> {
    return IobCustomerDetail.query()
      .where('status', IobStatusEnum.APPLICATION_SUBMITTED)
      .andWhere('subStatus', IobSubStatusEnum.APPLICATION_DECISION_PENDING)
      .andWhereRaw(`meta ->> 'customerType' = '${CustomerTypeEnum.ETB}'`)
      .if(this.iobCustomerDetailId, (query) => query.andWhere('id', this.iobCustomerDetailId))
      .if(this.from, (query) => query.where('created_at', '>=', this.from))
      .if(this.to, (query) => query.where('created_at', '<=', this.to));
  }
}
