import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import { join } from 'node:path';
import os from 'node:os';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import UpiTransactionService from 'App/Services/Clickhouse/UpiTransactionService';
import Zip from 'App/Utils/Zip';
import Excel from 'exceljs';

export enum UpiWebhookReportTypeEnum {
  RAW = 'raw',
  PARSED = 'parsed',
}

type CsvValue = string | number | boolean | null;
type ClickhouseRow = Record<string, CsvValue>;

class UpiClickhouseReport {
  private readonly reportRecipients: Record<
    UpiWebhookReportTypeEnum,
    {
      recipients: string[];
      subject: string;
      text: string;
      password: string;
    }
  > = {
    [UpiWebhookReportTypeEnum.RAW]: {
      recipients: ['vipin.joshi@credilio.in', 'chirag.ahuja@credilio.in'],
      subject: 'UPI usage raw',
      text: 'UPI usage raw report',
      password: 'P8Vo15wzCPmC2r3C',
    },

    [UpiWebhookReportTypeEnum.PARSED]: {
      recipients: ['vipin.joshi@credilio.in', 'chirag.ahuja@credilio.in'],
      subject: 'UPI usage parsed',
      text: 'UPI usage parsed report',
      password: 'G1zU95wzCPmC2r3C',
    },
  };

  public async generateReport(options: { type: UpiWebhookReportTypeEnum }): Promise<string> {
    const result = await this.fetchRows(options.type);

    const fileName = `upi_${options.type}_clickhouse_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.xlsx`;
    const reportRecipients = this.reportRecipients[options.type];
    let columns = [{ header: 'No data found.' }];
    let data: Record<string, CsvValue>[] = [];
    if (result.length > 0) {
      columns = Object.keys(result[0]).map((field) => ({ header: this.formatHeader(field), key: field }));
      data = result;
    }

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet(options.type.toLowerCase());
    worksheet.columns = columns;
    worksheet.addRows(data);
    const rawData = await workbook.xlsx.writeBuffer();
    const buffer = rawData as unknown as Buffer;
    const file = join(os.tmpdir(), fileName);
    const zipFile = await Zip.file({
      inFile: file,
      buffer,
      ...(reportRecipients.password && { password: reportRecipients.password }),
    });

    const link = await DocumentService.uploadReportFile(zipFile);
    await this.sendReport({
      link,
      recipients: reportRecipients.recipients,
      subject: `${reportRecipients.subject} - ${DateTime.now().toFormat('dd-MM-yyyy HH:mm')}`,
      text: reportRecipients.text,
    });
    return link;
  }

  private async fetchRows(type: UpiWebhookReportTypeEnum): Promise<ClickhouseRow[]> {
    const resultSet =
      type === UpiWebhookReportTypeEnum.RAW
        ? await UpiTransactionService.getUpiRawReport()
        : await UpiTransactionService.getUpiParsedReport();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = await resultSet.json();
    return rows as ClickhouseRow[];
  }

  private formatHeader(key: string): string {
    if (key.toUpperCase() === key) {
      return key.replace(/_/g, ' ');
    }

    return key
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private async sendReport(options: {
    link: string;
    recipients: string[];
    subject: string;
    text?: string;
  }): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.QUERY_REPORT,
      email: options.recipients,
      params: {
        subject: options.subject,
        text: options.text,
        link: options.link,
      },
    };

    await EmailQueue.send(emailOptions);
  }
}

export default new UpiClickhouseReport();
