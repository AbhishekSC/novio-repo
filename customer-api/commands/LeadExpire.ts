import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import LeadExpireService from 'App/Services/LeadExpireService';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DateTime } from 'luxon';

type SupportedLenderType =
  | LenderEnum.CREDILIO_GILD
  | LenderEnum.DCB_NOVIO
  | LenderEnum.YES_NOVIO
  | LenderEnum.IOB_NOVIO;

export default class LeadExpire extends BaseCommand {
  public static commandName = 'lead:expire';

  public static description = 'Mark leads as expired if updated before the last 30 days, but still in pending status.';

  @flags.string({
    description: '(Optional) Lender ID to process. Supported: CREDILIO_GILD, DCB_NOVIO, YES_NOVIO.',
  })
  public lender: string;

  @flags.string({ description: 'Start date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'End date (yyyy-MM-dd)' })
  public to: string;

  @flags.number({ description: 'Number of records to process per batch' })
  public batchSize: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const supportedLenders: SupportedLenderType[] = [
      LenderEnum.CREDILIO_GILD,
      LenderEnum.DCB_NOVIO,
      LenderEnum.YES_NOVIO,
      LenderEnum.IOB_NOVIO,
    ];

    if (this.lender && !supportedLenders.includes(this.lender as SupportedLenderType)) {
      this.logger.error(`Unsupported lenderId: ${this.lender}. Supported: ${supportedLenders.join(', ')}`);
      process.exit(1);
    }

    const lendersToProcess = this.lender ? [this.lender as SupportedLenderType] : supportedLenders;
    const batchSize = this.batchSize || 100;

    this.logger.info(`PROCESS STARTED for lenders: ${lendersToProcess.join(', ')}, Date: ${DateTime.now().toISO()}`);
    let totalExpired = 0;

    try {
      for (const lender of lendersToProcess) {
        this.logger.info(`Processing lender: ${lender}`);
        const { expiredCount } = await LeadExpireService.expireLeads({
          lender,
          batchSize,
          fromDate: this.from,
          toDate: this.to,
        });
        this.logger.info(`Lender ${lender}: ${expiredCount} leads expired`);
        totalExpired += expiredCount;
      }

      this.logger.info(`PROCESS COMPLETED. Total leads expired: ${totalExpired}, Date: ${DateTime.now().toISO()}`);
    } catch (error) {
      this.logger.error(`PROCESS FAILED: ${error.message || error}`);
      process.exit(1);
    }

    process.exit(0);
  }
}
