import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import DeviceSecurityValidationReport from 'App/Reports/DeviceSecurityValidationReport';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

export default class DeviceSecurityValidationDetailReport extends BaseCommand {
  public static commandName = 'report:device-security-detail';

  public static description = 'Device security validation report';

  @flags.string({ description: 'Start Date for the report' })
  public from: string;

  @flags.string({ description: 'End Date for the report' })
  public to: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let startDate = DateTime.now().startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    let endDate = DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const startTime = process.hrtime.bigint();

    const securityReport = new DeviceSecurityValidationReport();
    await securityReport.sendReport({ startDate, endDate });

    const endTime = process.hrtime.bigint();
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('PROCESS STOPPED!!!');
  }
}
