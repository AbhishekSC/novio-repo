import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobQueue from 'App/Queues/IobQueue';
import Utils from 'App/Utils/Utils';
import { IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { DateTime } from 'luxon';

export default class IobRazorpayCheckPaymentStatus extends BaseCommand {
  public static commandName = 'iob:check-payment-status';

  public static description =
    'Check payment status where payment was made more than 5 minutes ago and status is in progress.';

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
    this.logger.info(`PROCESS STARTED!!! ${DateTime.now()}`);

    const iobCustomerDetails = await IobCustomerDetail.query()
      .select('id', 'customerId')
      .where({ status: IobStatusEnum.FD_PAYMENT })
      .andWhereIn('subStatus', [IobSubStatusEnum.PAYMENT_INITIATED, IobSubStatusEnum.PAYMENT_PROCESSING])
      .if(this.iobCustomerDetailId, (query) => {
        query.where('id', this.iobCustomerDetailId);
      })
      .whereRaw(`"updated_at" <= NOW() - INTERVAL '20 minutes'`);

    for (const [index, iobCustomerDetail] of iobCustomerDetails.entries()) {
      try {
        await IobQueue.send({
          customerId: iobCustomerDetail.customerId,
          iobCustomerDetailId: iobCustomerDetail.id,
          step: IobQueueLogStepEnum.CHECK_PAYMENT_STATUS,
        });
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index + 1, iobCustomerDetails.length)}`);
      } catch (error) {
        this.logger.error(`Error processing IobCustomerDetail ID ${iobCustomerDetail.id}: ${error.message}`);
      }
    }

    this.logger.info(`PROCESS COMPLETED!!! ${DateTime.now()}`);
  }
}
