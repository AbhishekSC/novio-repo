import { DateTime } from 'luxon';
import os from 'node:os';
import { join } from 'node:path';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import ReferEarnService from 'App/Services/Clickhouse/ReferEarnService';
import Zip from 'App/Utils/Zip';
import Excel from 'exceljs';

export enum ReferEarnReportTypeEnum {
  CREDIT_COIN = 'credit-coin',
  REFERRAL = 'referral',
}

type CsvValue = string | number | boolean | null;
type ClickhouseRow = Record<string, CsvValue>;

class ReferEarnReport {
  private readonly defaultRecipients: Record<
    ReferEarnReportTypeEnum,
    {
      recipients: string[];
      subject: string;
      text: string;
      password?: string;
    }
  > = {
    [ReferEarnReportTypeEnum.CREDIT_COIN]: {
      recipients: [
        'mohid@credilio.in',
        'rolvy@credilio.in',
        'munjal@credilio.in',
        'abhishek.daware@credilio.in',
        'kartik.shanker@credilio.in',
        'sandeep@credilio.in',
        'amrita.jagtap@credilio.in',
        'prable.pawar@credilio.in',
        'ninad.sawardekar@credilio.in',
        'poonam.kanojiya@credilio.in',
        'akshay.solanki@novio.in',
      ],
      subject: 'Refer and Earn Referral Report',
      text: 'Refer and Earn Referral Report',
      password: 'R1zU95wzCPmC2r3C',
    },
    [ReferEarnReportTypeEnum.REFERRAL]: {
      recipients: ['akshay.solanki@novio.in', 'mohid@credilio.in'],
      subject: 'Refer and Earn Coin Credit Report',
      text: 'Refer and Earn Coin Credit Report',
    },
  };

  public async generateAndShareReport(options: { type: ReferEarnReportTypeEnum }): Promise<string> {
    const result = await this.fetchRows(options.type);
    const reportRecipients = this.defaultRecipients[options.type];

    const fileName = `refer_earn_${options.type}_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;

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

  private async fetchRows(type: ReferEarnReportTypeEnum): Promise<ClickhouseRow[]> {
    const resultSet =
      type === ReferEarnReportTypeEnum.CREDIT_COIN
        ? await ReferEarnService.getReferEarnCreditCoinReport()
        : await ReferEarnService.getReferEarnReferralReport();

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

export default new ReferEarnReport();
