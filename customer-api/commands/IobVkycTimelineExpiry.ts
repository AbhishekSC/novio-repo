import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobQueue from 'App/Queues/IobQueue';
import Utils from 'App/Utils/Utils';
import { CustomerTypeEnum, IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CountType } from 'Contracts/types/Core';

export default class IobVkycTimelineExpiry extends BaseCommand {
  public static commandName = 'iob:vkyc-timeline-expiry';

  public static description =
    'Mark IOB leads as fd or application expired where FD payment was made more than 5 days ago';

  @flags.number({ description: 'Batch size for processing leads' })
  public batchSize: number;

  @flags.number({ description: 'Process specific IobCustomerDetail by ID', alias: 'id' })
  public iobCustomerDetailId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const batchSize = this.batchSize ?? 100;

    const [{ count }] = await this.baseQuery().pojo<CountType>().count('*');
    this.logger.info(`Total leads to process: ${count}`);

    if (count === 0) {
      return;
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const leads = await this.baseQuery().limit(batchSize);

      for (const [entry, iobCustomerDetail] of leads.entries()) {
        try {
          await IobQueue.send({
            customerId: iobCustomerDetail.customerId,
            iobCustomerDetailId: iobCustomerDetail.id,
            step: IobQueueLogStepEnum.HANDLE_FD_EXPIRY,
          });

          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          this.logger.error(`Failed to process IobCustomerDetail ID: ${iobCustomerDetail.id} - ${errorMessage}`);
        }
      }
    }

    this.logger.info(`PROCESS COMPLETED!!!`);
  }

  private baseQuery(): ModelQueryBuilderContract<typeof IobCustomerDetail> {
    return IobCustomerDetail.query()
      .whereRaw(`(meta->>'fdPaymentSuccessAt') IS NOT NULL`)
      .andWhereRaw(`(meta->>'fdPaymentSuccessAt')::timestamptz <= NOW() - INTERVAL '5 days'`)
      .whereIn('status', [IobStatusEnum.PERSONAL_DETAILS, IobStatusEnum.VIDEO_KYC])
      .whereIn('subStatus', [
        IobSubStatusEnum.DROPPED_AT_PERSONAL_INFORMATION_SCREEN,
        IobSubStatusEnum.DROPPED_AT_EMPLOYMENT_DETAILS_SCREEN,
        IobSubStatusEnum.DROPPED_AT_ADDITIONAL_INFORMATION_SCREEN,
        IobSubStatusEnum.DROPPED_AT_RELIGION_SCREEN,
        IobSubStatusEnum.DROPPED_AT_CASTE_SCREEN,
        IobSubStatusEnum.DROPPED_AT_ADDRESS_SCREEN,
        IobSubStatusEnum.DROPPED_AT_REVIEW_SCREEN,
        IobSubStatusEnum.DROPPED_AT_NOMINEE_SCREEN,
        IobSubStatusEnum.DROPPED_AT_NAME_ON_CARD_SCREEN,
        IobSubStatusEnum.NAME_ON_CARD_RETRY,
        IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED,
        IobSubStatusEnum.DROPPED_AT_VKYC_SCREEN,
        IobSubStatusEnum.VKYC_IN_PROGRESS,
        IobSubStatusEnum.RETRY_VKYC,
      ])
      .andWhereRaw(`meta ->> 'customerType' = '${CustomerTypeEnum.NTB}'`)
      .if(this.iobCustomerDetailId, (query) => query.where('id', this.iobCustomerDetailId));
  }
}
