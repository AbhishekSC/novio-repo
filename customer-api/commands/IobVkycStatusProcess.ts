import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobQueue from 'App/Queues/IobQueue';
import Utils from 'App/Utils/Utils';
import { CustomerTypeEnum, IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CountType } from 'Contracts/types/Core';

export default class IobVkycStatusProcess extends BaseCommand {
  public static commandName = 'iob:vkyc-status-process';

  public static description = 'Process IOB customers which status is vkyc in progress or approved and subsequent APIs';

  @flags.number({ description: 'Manually change the batch size of the entries' })
  public batchSize: string;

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
    this.logger.info('IOB VKYC Status Process - STARTED!!!');
    const batchSize = Number(this.batchSize ?? 100);

    const [{ count }] = await this.baseQuery().pojo<CountType>().count('*');

    this.logger.info(`Total lead to process: ${count}`);

    if (count === 0) {
      this.logger.info('No lead to process');
      return;
    }

    const loopSize = Math.ceil(count / batchSize);
    let processedCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const iobCustomerDetails = await this.baseQuery()
        .pojo<{ id: number; customerId: number }>()
        .select({ id: 'id', customerId: 'customer_id' })
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, iobCustomerDetail] of iobCustomerDetails.entries()) {
        try {
          await IobQueue.send({
            customerId: iobCustomerDetail.customerId,
            iobCustomerDetailId: iobCustomerDetail.id,
            step: IobQueueLogStepEnum.PROCESS_VKYC_STATUS,
          });
          processedCount++;
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        } catch (error) {
          this.logger.error(`Failed to queue IobCustomerDetail ID: ${iobCustomerDetail.id} - ${error.message}`);
        }
      }
    }

    this.logger.info(`IOB VKYC Status Process - COMPLETED!!! Processed: ${processedCount}/${count}`);
  }

  private baseQuery(): ModelQueryBuilderContract<typeof IobCustomerDetail> {
    return IobCustomerDetail.query()
      .whereIn('status', [IobStatusEnum.VIDEO_KYC, IobStatusEnum.APPLICATION_SUBMITTED])
      .andWhereIn('subStatus', [
        IobSubStatusEnum.RETRY_VKYC,
        IobSubStatusEnum.VKYC_IN_PROGRESS,
        IobSubStatusEnum.APPLICATION_DECISION_PENDING,
        IobSubStatusEnum.VKYC_DECISION_PENDING,
      ])
      .whereRaw("updated_at < NOW() - INTERVAL '1 hour'")
      .andWhereRaw(`meta ->> 'customerType' = '${CustomerTypeEnum.NTB}'`)
      .if(this.from, (query) => query.where('created_at', '>=', this.from))
      .if(this.to, (query) => query.where('created_at', '<=', this.to));
  }
}
