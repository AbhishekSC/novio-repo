import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import ReferEarnService from 'App/Services/Clickhouse/ReferEarnService';

export enum ReferEarnPayoutReportTypeEnum {
  FINANCE = 'finance',
  MARKETING = 'marketing',
}

interface ReferEarnPayoutQueryResult {
  id: string;
  vpa_id: string | null;
  lender_id: string;
  card_issued_date: string | null;
  credilio_lead_id: string | null;
  novio_id: string;
  mobile_no: string;
  name: string;
  type: string;
  referee_novio_id: string;
  payment_amount: number;
  initial_fd_amount: string | null;
  fd_amount: number | null;
  campaign_name: string | null;
  payment_status: string;
  payment_date: string | null;
  utr: string | null;
  comment: string | null;
  remark: string | null;
}

export default class ReferEarnPayoutReport {
  private logger = new Logger();

  public async generateAndSendReport(): Promise<void> {
    const batchSize = 10000;
    const totalCount = await this.fetchTotalCount();

    const fileName = `refer_earn_payout_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({ fileName });

    const emptyRow = this.buildRow({
      id: '',
      lender_id: '',
      card_issued_date: '',
      credilio_lead_id: '',
      novio_id: '',
      mobile_no: '',
      name: '',
      vpa_id: '',
      type: '',
      referee_novio_id: '',
      payment_amount: 0,
      initial_fd_amount: '',
      fd_amount: 0,
      campaign_name: '',
      payment_status: '',
      payment_date: '',
      utr: '',
      comment: '',
      remark: '',
    });

    if (totalCount === 0) {
      DocumentService.initiateCSVTransform(emptyRow, readStream, writeStream);
    }

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const rows = await this.fetchRows({ offset, batchSize });

      for (const [index, row] of rows.entries()) {
        const mappedRow = this.buildRow(row);
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(mappedRow, readStream, writeStream);
        }
        readStream.push(mappedRow);
        await ReferralRewardTransaction.validateUpdate(row.id, { isPayoutSent: true, payoutSentAt: DateTime.now() });
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }

    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendReport(link);
  }

  private buildRow(row: ReferEarnPayoutQueryResult): Record<string, unknown> {
    return {
      Id: `#${row.id}`,
      Lender: row.lender_id,
      'Credilio Lead ID': row.credilio_lead_id,
      'Card issued date': row.card_issued_date,
      'vpa id': row.vpa_id,
      'novio ID': row.novio_id,
      'Mobile no': row.mobile_no,
      Name: row.name,
      Type: row.type,
      'Referee novio id': row.referee_novio_id,
      'Initial FD Amount': row.initial_fd_amount,
      'FD Amount': row.fd_amount,
      'Campaign Name': row.campaign_name,
      'Payment Amount': row.payment_amount,
      'Payment Date': row.payment_date,
      'Payment Status': row.payment_status,
      UTR: '',
      Remarks: '',
      Comment: row.comment,
    };
  }

  public getDateRange(type: ReferEarnPayoutReportTypeEnum, date?: string): { startDate: string; endDate: string } {
    const now = DateTime.now();
    if (type === ReferEarnPayoutReportTypeEnum.MARKETING) {
      const previousMonth =
        date && DateTime.fromFormat(date, 'yyyy-MM-dd').isValid
          ? DateTime.fromFormat(date, 'yyyy-MM-dd').toUTC()
          : now.minus({ months: 1 });
      return {
        startDate: previousMonth.startOf('month').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
        endDate: previousMonth.endOf('month').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
      };
    }

    // Finance: send last month's report (e.g. if current month is May, report is for March)
    const twoMonthsAgo =
      date && DateTime.fromFormat(date, 'yyyy-MM-dd').isValid
        ? DateTime.fromFormat(date, 'yyyy-MM-dd').toUTC()
        : now.minus({ months: 2 });
    return {
      startDate: twoMonthsAgo.startOf('month').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
      endDate: twoMonthsAgo.endOf('month').toUTC().toFormat('yyyy-MM-dd HH:mm:ss'),
    };
  }

  private async fetchTotalCount(): Promise<number> {
    const resultSet = await ReferEarnService.referEarnPayoutReport({ countOnly: true });
    const rows = (await resultSet.json()) as unknown as CountType[];
    return Number(rows[0]?.count ?? 0);
  }

  private async fetchRows(options: { offset: number; batchSize: number }): Promise<ReferEarnPayoutQueryResult[]> {
    const resultSet = await ReferEarnService.referEarnPayoutReport(options);
    return (await resultSet.json()) as unknown as ReferEarnPayoutQueryResult[];
  }

  private async sendReport(link: string): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.REFER_EARN_PAYOUT_REPORT,
      email: ['jyoti.gupta@novio.in', 'kartik.shanker@credilio.in', 'sandeep@credilio.in', 'akshay.solanki@novio.in'],
      params: {
        subject: `ReferEarn Payout Report - ${DateTime.now().toFormat('dd-MM-yyyy')}`,
        text: `Attached is the ReferEarn Payout Report for ${DateTime.now().toFormat(
          'dd-MM-yyyy',
        )}. You can also download the report from the following`,
        link,
      },
    };

    await EmailQueue.send(emailOptions);
  }
}
