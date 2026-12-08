import { BaseCommand } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import Customer from 'App/Models/Customer';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';

type FailedUserCardClosureWithdrawalDataType = {
  custome_id: string;
  mobile: number;
  card_closure_initiated_at: Date | string;
  credit_card_closure_withdrawal_at: Date | string;
  response: string;
};

export default class SbmCardClosureWithdrawalFailureReport extends BaseCommand {
  public static commandName = 'report:sbm-card-closure-withdrawal-failure';

  public static description = 'Generate and send failed retention API report';

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const batchSize = 1000;

    const [{ count: totalCount }] = (await this.getSbmCardClosureFailedLogs({ countOnly: true })) as CountType[];

    if (totalCount === 0) {
      this.logger.info('No failed retention cases found.');
      process.exit();
    }

    this.logger.info(`Total failed records to process: ${totalCount}`);

    const totalBatches = Math.ceil(totalCount / batchSize);
    const fileName = `sbm_cardclosure_withdrawal_failure_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({ fileName });

    let headerWritten = false;

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const records = (await this.getSbmCardClosureFailedLogs({
        batchSize,
        offset,
      })) as FailedUserCardClosureWithdrawalDataType[];

      const sbmCardClosureFailedLogs = this.formatSBMCardClosureFailedLogs(records);
      for (const [index, record] of sbmCardClosureFailedLogs.entries()) {
        if (!headerWritten && index === 0) {
          DocumentService.initiateCSVTransform(record, readStream, writeStream);
          headerWritten = true;
        }
        readStream.push(record);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }

    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });

    await this.sendEmail(link);

    this.logger.success(`Report generated and emailed successfully with ${totalCount} records.`);
  }

  private async sendEmail(link: string): Promise<void> {
    const now = DateTime.now();
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.SBM_CARD_CLOSURE_WITHDRAWAL_FAILURE_REPORT,
      email: [
        'kartik.shanker@credilio.in',
        'priyanka.maurya@credilio.in',
        'mohid@credilio.in',
        'diptanu.ghosh@credilio.in',
        'abhishek.daware@credilio.in',
        'priyanka.maurya@credilio.in',
        'neelam@credilio.in',
        'pawan.pandey@credilio.in',
      ],
      params: {
        subject: `SBM Card Closure Withdrawal Failure Report - ${now.toFormat('dd-MM-yyyy HH:mm')}`,
        text: 'Please find the attached report of sbm cardclosure withdrawal failure.',
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }

  private async getSbmCardClosureFailedLogs(options?: {
    countOnly?: boolean;
    batchSize?: number;
    offset?: number;
  }): Promise<FailedUserCardClosureWithdrawalDataType[] | CountType[]> {
    const baseQuery = SpenseRequestResponseLog.query()
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerDetail.queryColumn('customerId'),
        SpenseRequestResponseLog.queryColumn('customerId'),
      )
      .leftJoin(Customer.table, Customer.queryColumn('id'), SpenseRequestResponseLog.queryColumn('customerId'))
      .where(SpenseRequestResponseLog.queryColumn('step'), SpenseStepEnum.SPENSE_USER_RETENTION)
      .andWhere(SbmCustomerDetail.queryColumn('creditCardClosureInitiated'), true)
      .andWhere(SpenseRequestResponseLog.queryColumn('status'), ResponseStatusEnum.FAILED)
      .andWhere(SbmCustomerDetail.queryColumn('creditCardClosureWithdraw'), false);

    if (options && options.offset !== undefined && options.batchSize && !options.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options?.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<FailedUserCardClosureWithdrawalDataType>()
          .select(
            Customer.queryColumn('code') + ' as custome_id',
            SbmCustomerDetail.queryColumn('mobile') + ' as mobile',
            SbmCustomerDetail.queryColumn('creditCardClosureInitiatedAt') + ' as card_closure_initiated_at',
            SpenseRequestResponseLog.queryColumn('createdAt') + ' as credit_card_closure_withdrawal_at',
            SpenseRequestResponseLog.queryColumn('response') + ' as response',
          )
          .orderBy(SpenseRequestResponseLog.queryColumn('createdAt'), 'desc');
  }

  private formatSBMCardClosureFailedLogs(
    logs: FailedUserCardClosureWithdrawalDataType[],
  ): FailedUserCardClosureWithdrawalDataType[] {
    return logs.map((row: FailedUserCardClosureWithdrawalDataType) => ({
      custome_id: row.custome_id,
      mobile: row.mobile,
      card_closure_initiated_at: DateTime.fromJSDate(new Date(row.card_closure_initiated_at)).toFormat(
        'yyyy-MM-dd HH:mm:ss',
      ),
      credit_card_closure_withdrawal_at: DateTime.fromJSDate(new Date(row.credit_card_closure_withdrawal_at)).toFormat(
        'yyyy-MM-dd HH:mm:ss',
      ),
      response: row.response,
    }));
  }
}
