import { BaseCommand } from '@adonisjs/core/build/standalone';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import CustomerRewardsVelocityAlertReport from 'App/Reports/CustomerRewardsVelocityAlertReport';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { DateTime } from 'luxon';

export default class RewardsVelocityAlertReport extends BaseCommand {
  public static commandName = 'rewards:velocity-alert-report';

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const startTime = process.hrtime.bigint();
    const customerRewardsVelocityAlertReport = new CustomerRewardsVelocityAlertReport();
    const reports = await customerRewardsVelocityAlertReport.generateRewardsVelocityReport();

    if (reports.status) {
      const emailOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.SYSTEM_REWARDS_LIMIT_REACHED,
        email: [
          'priyanka.maurya@credilio.in',
          'diptanu.ghosh@credilio.in',
          'abhishek.daware@credilio.in',
          'munjal@credilio.in',
          'rolvy@credilio.in',
          'mohid@credilio.in',
          'priyanka.maurya@credilio.in',
        ],
        params: {
          subject: `System Milestone breached - ${DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss')}`,
          text: `Attached of The System Milestone breached on ${DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss')}.`,
          link: reports.link,
        },
      };

      await EmailQueue.sendInstant(emailOptions);
    }

    const endTime = process.hrtime.bigint();
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
