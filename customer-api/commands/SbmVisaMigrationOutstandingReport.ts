import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import SbmVisaUser from 'App/Models/SbmVisaUser';
import MigrationPreviewOutstandingService from 'App/Libraries/Spense/MigrationPreviewOutstanding';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

type VisaOutstandingEligibleUserType = {
  code: string | null;
  mobile: number;
  fullName: string | null;
};

type VisaOutstandingReportRowType = {
  'customer id (novio id)': string;
  'phone number': number;
  'customer name': string;
  '0 outstanding': 'Yes' | 'No';
  'outstanding amount': number;
  remark?: string;
};

const EMAIL_LIST = [
  'amrita.jagtap@novio.in',
  'prable.pawar@novio.in',
  'ninad.sawardekar@novio.in',
  'sandeep@novio.in',
  'kartik.shanker@novio.in',
  'priyanka.maurya@novio.in',
  'arpit.yadav@novio.in',
  'rolvy@novio.in',
  'pradnya@novio.in',
  'ankush.seth@novio.in',
  'atish.singh@novio.in',
  'jeetender.chablani.ext@novio.in',
  'abhishek.daware@novio.in',
  'vaishali.sanghavi@novio.in',
  'akshay.solanki@novio.in',
];

export default class SbmVisaMigrationOutstandingReport extends BaseCommand {
  public static commandName = 'report:sbm-visa-migration-outstanding';

  public static description = 'Generate and send SBM visa migration outstanding report';

  @flags.string({ description: 'From Date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'To Date (yyyy-MM-dd)' })
  public to: string;

  @flags.string({ description: 'Mobile' })
  public mobile: string;

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const batchSize = 500;
    const [{ count: totalCount }] = (await this.getEligibleUsers({ countOnly: true })) as CountType[];

    const fileName = `sbm_visa_migration_outstanding_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({ fileName });

    const emptyRow = this.getFormattedRow('', 0, 0);

    if (totalCount === 0) {
      DocumentService.initiateCSVTransform(emptyRow, readStream, writeStream);
      const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
      await this.sendEmail(link, 0);
      this.logger.info('No eligible users found. Empty report generated and sent.');
      process.exit();
    }

    const totalBatches = Math.ceil(totalCount / batchSize);
    let headerWritten = false;

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const users = (await this.getEligibleUsers({
        batchSize,
        offset,
      })) as VisaOutstandingEligibleUserType[];

      for (const [index, user] of users.entries()) {
        const { outStandigAmount, remark } = await this.getOutstandingAmount(user.mobile);
        const row = this.getFormattedRow(user.code ?? '', user.mobile, outStandigAmount, remark, user.fullName ?? '');

        if (!headerWritten) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
          headerWritten = true;
        }

        readStream.push(row);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }

    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendEmail(link, totalCount);

    this.logger.success(`Report generated and emailed successfully with ${totalCount} records.`);
    process.exit();
  }

  private async getEligibleUsers(options?: {
    countOnly?: boolean;
    batchSize?: number;
    offset?: number;
  }): Promise<VisaOutstandingEligibleUserType[] | CountType[]> {
    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const baseQuery = SbmVisaUser.query()
      .leftJoin(SbmCustomerDetail.table, SbmCustomerDetail.queryColumn('mobile'), SbmVisaUser.queryColumn('mobile'))
      .leftJoin(DcbCustomerDetail.table, DcbCustomerDetail.queryColumn('mobile'), SbmVisaUser.queryColumn('mobile'))
      .leftJoin(
        YesBankCustomerDetail.table,
        YesBankCustomerDetail.queryColumn('mobile'),
        SbmVisaUser.queryColumn('mobile'),
      )
      .leftJoin(Mobile.table, Mobile.queryColumn('mobile'), SbmVisaUser.queryColumn('mobile'))
      .leftJoin(Customer.table, Customer.queryColumn('id'), Mobile.queryColumn('customerId'))
      .where((query) => {
        query
          .where((subQuery) =>
            subQuery
              .where(SbmCustomerDetail.queryColumn('cardIssued'), false)
              .orWhereNull(SbmCustomerDetail.queryColumn('cardIssued')),
          )
          .where((subQuery) =>
            subQuery
              .where(DcbCustomerDetail.queryColumn('cardIssued'), false)
              .orWhereNull(DcbCustomerDetail.queryColumn('cardIssued')),
          )
          .where((subQuery) =>
            subQuery
              .where(YesBankCustomerDetail.queryColumn('isCardIssued'), false)
              .orWhereNull(YesBankCustomerDetail.queryColumn('isCardIssued')),
          );
      })
      .if(this.from && this.to, (query) =>
        query.whereBetween(SbmVisaUser.queryColumn('createdAt'), [startDate, endDate]),
      );

    if (this.mobile) {
      baseQuery.where(SbmVisaUser.queryColumn('mobile'), this.mobile);
    }

    if (options?.countOnly) {
      return baseQuery.pojo<CountType>().countDistinct(SbmVisaUser.queryColumn('mobile') + ' as count');
    }

    if (options && options.offset !== undefined && options.batchSize) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return baseQuery
      .pojo<VisaOutstandingEligibleUserType>()
      .distinct(SbmVisaUser.queryColumn('mobile'))
      .select([
        Customer.queryColumn('code'),
        SbmVisaUser.queryColumn('mobile'),
        `${Customer.queryColumn('fullName')} AS fullName`,
      ])
      .orderBy(SbmVisaUser.queryColumn('mobile'));
  }

  private getFormattedRow(
    code: string,
    mobile: number,
    outstandingAmount: number,
    remark?: string,
    customerName = '',
  ): VisaOutstandingReportRowType {
    const normalizedOutstandingAmount = outstandingAmount > 0 ? outstandingAmount : 0;

    return {
      'customer id (novio id)': code,
      'phone number': mobile,
      '0 outstanding': normalizedOutstandingAmount === 0 ? 'Yes' : 'No',
      'outstanding amount': normalizedOutstandingAmount,
      remark: remark,
      'customer name': customerName,
    };
  }

  private async getOutstandingAmount(phoneNumber: number): Promise<{ outStandigAmount: number; remark?: string }> {
    const requestPayload = { phone: String(phoneNumber) };
    const metricCode = MonitoringCode.SBM_VISA2RUPAY_PREVIEW_OUTSTANDING;
    const startTime = Date.now();

    try {
      const migrationService = new MigrationPreviewOutstandingService();
      const response = await migrationService.call(requestPayload);
      const responseTime = Date.now() - startTime;
      const outstandingAmount = Number(response?.response?.data?.totalPayable ?? 0);
      const remark = response?.response?.message ?? '';
      MonitoringService.logMetric({
        code: metricCode,
        responseTime,
        status: 'success',
        payload: requestPayload,
        response: response.response,
      });

      return { outStandigAmount: Number.isNaN(outstandingAmount) ? 0 : outstandingAmount, remark };
    } catch (error) {
      const responseTime = Date.now() - startTime;

      MonitoringService.logMetric({
        code: metricCode,
        responseTime,
        status: 'error',
        payload: requestPayload,
        error: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          message: (error as any)?.message,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          stack: (error as any)?.stack,
        },
      });

      return { outStandigAmount: 0, remark: error?.message || 'Error fetching outstanding amount' };
    }
  }

  private async sendEmail(link: string, totalCount: number): Promise<void> {
    const now = DateTime.now();

    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.QUERY_REPORT,
      email: EMAIL_LIST,
      params: {
        subject: `SBM Visa Migration Outstanding Report - ${now.toFormat('dd-MM-yyyy HH:mm')}`,
        text: `Please find the SBM Visa migration outstanding report. Total eligible users: ${totalCount}.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }
}
