import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import Utils from 'App/Utils/Utils';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CountType } from 'Contracts/types/Core';

export default class IobAadhaarTimelineExpiry extends BaseCommand {
  public static commandName = 'iob:aadhaar-timeline-expiry';

  public static description =
    'Mark IOB leads as timeline exceeded where aadhaar was verified more than 10 days ago and customer is not complete payment yet';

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
          await IobHelper.updateWithTimeline(
            iobCustomerDetail,
            {
              meta: Object.assign(iobCustomerDetail.meta ?? {}, {
                aadhaarSuccessAt: null,
                customerPrecheckInitiatedAt: null,
                customerPrecheckCompletedAt: null,
              }),
            },
            {
              status: IobStatusEnum.TIMELINE_EXCEEDED,
              subStatus: IobSubStatusEnum.INITIATE_NEW_APPLICATION,
            },
          );

          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            meta: IobHelper.buildNovioMeta(
              Object.assign(iobCustomerDetail.meta ?? {}, {
                aadhaarSuccessAt: null,
                customerPrecheckInitiatedAt: null,
                customerPrecheckCompletedAt: null,
              }),
            ),
          });

          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          this.logger.error(`Failed to process IobCustomerDetail ID: ${iobCustomerDetail.id} - ${errorMessage}`);
        }
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }

  private baseQuery(): ModelQueryBuilderContract<typeof IobCustomerDetail> {
    return IobCustomerDetail.query()
      .whereRaw(`(meta->>'aadhaarSuccessAt') IS NOT NULL`)
      .andWhereRaw(`(meta->>'aadhaarSuccessAt')::timestamptz <= NOW() - INTERVAL '10 days'`)
      .andWhereRaw(`(COALESCE((meta->>'fdRetrycount')::int, 0) = 0)`)
      .whereIn('subStatus', [
        IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
        IobSubStatusEnum.DROPPED_AT_BANK_ACCOUNT_DETAILS,
        IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED,
        IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN,
        IobSubStatusEnum.BANK_VERIFICATION_RETRY,
      ])
      .if(this.iobCustomerDetailId, (query) => query.where('id', this.iobCustomerDetailId));
  }
}
