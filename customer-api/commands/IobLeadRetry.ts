import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerTimeline from 'App/Models/IobCustomerTimeline';
import IobQueue from 'App/Queues/IobQueue';
import Utils from 'App/Utils/Utils';
import { IobQueueLogStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

const RETRY_THRESHOLD_MINUTES = 5;

export default class IobLeadRetry extends BaseCommand {
  public static commandName = 'iob:lead-retry';

  public static description = 'Retry IOB leads stuck at PAN Screen or Name on Card Screen';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    await this.retryPanScreenLeads();
    await this.retryNameOnCardLeads();
    this.logger.info('PROCESS COMPLETED!!!');
  }

  private async retryPanScreenLeads(): Promise<void> {
    this.logger.info('Processing PAN Screen Retry leads');

    const cutoff = DateTime.now().minus({ minutes: RETRY_THRESHOLD_MINUTES });

    const [{ count }] = await IobCustomerDetail.query()
      .where({ subStatus: IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY })
      .whereRaw(`(meta->>'customerPrecheckInitiatedAt')::timestamptz <= ?`, [cutoff.toISO()])
      .pojo<CountType>()
      .count('*');

    this.logger.info(`Total PAN Screen Retry leads: ${count}`);

    if (count === 0) {
      this.logger.info('No PAN Screen Retry leads to process');
      return;
    }

    const leads = await IobCustomerDetail.query()
      .where({ subStatus: IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY })
      .whereRaw(`(meta->>'customerPrecheckInitiatedAt')::timestamptz <= ?`, [cutoff.toISO()])
      .select('id', 'customer_id');

    for (const [index, lead] of leads.entries()) {
      await IobCustomerDetail.validateUpdate(lead.id, {
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.PAN_DETAILS_SUBMITTED,
      });

      await IobCustomerTimeline.validateCreate({
        iobCustomerDetailId: lead.id,
        customerId: lead.customerId,
        status: IobStatusEnum.KYC_STAGE,
        subStatus: IobSubStatusEnum.PAN_DETAILS_SUBMITTED,
      });

      await IobQueue.send({
        customerId: lead.customerId,
        iobCustomerDetailId: lead.id,
        step: IobQueueLogStepEnum.CUSTOMER_PRECHECK,
      });

      this.logger.logUpdate(`PAN SCREEN PROGRESS: ${Utils.getProgressBar(index + 1, count)}`);
    }
  }

  private async retryNameOnCardLeads(): Promise<void> {
    this.logger.info('Processing Name on Card Retry leads...');

    const cutoff = DateTime.now().minus({ minutes: RETRY_THRESHOLD_MINUTES });

    const [{ count }] = await IobCustomerDetail.query()
      .where({ subStatus: IobSubStatusEnum.NAME_ON_CARD_RETRY })
      .whereRaw(`(meta->>'ntbVerificationInitiatedAt')::timestamptz <= ?`, [cutoff.toISO()])
      .pojo<CountType>()
      .count('*');

    this.logger.info(`Total Name on Card Retry leads: ${count}`);

    if (count === 0) {
      this.logger.info('No Name on Card Retry leads to process');
      return;
    }

    const leads = await IobCustomerDetail.query()
      .where({ subStatus: IobSubStatusEnum.NAME_ON_CARD_RETRY })
      .whereRaw(`(meta->>'ntbVerificationInitiatedAt')::timestamptz <= ?`, [cutoff.toISO()])
      .select('id', 'customer_id');

    for (const [index, lead] of leads.entries()) {
      await IobCustomerDetail.validateUpdate(lead.id, {
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED,
      });

      await IobCustomerTimeline.validateCreate({
        customerId: lead.customerId,
        iobCustomerDetailId: lead.id,
        status: IobStatusEnum.PERSONAL_DETAILS,
        subStatus: IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED,
      });

      await IobQueue.send({
        customerId: lead.customerId,
        iobCustomerDetailId: lead.id,
        step: IobQueueLogStepEnum.NTB_PROFILE_CHECK,
      });

      this.logger.logUpdate(`NAME ON CARD PROGRESS: ${Utils.getProgressBar(index + 1, count)}`);
    }
  }
}
