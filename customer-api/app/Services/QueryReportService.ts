import { DateTime } from 'luxon';
import { parseExpression } from 'cron-parser';
import Database from '@ioc:Adonis/Lucid/Database';
import QueryReport from 'App/Models/QueryReport';
import View from '@ioc:Adonis/Core/View';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import Zip from 'App/Utils/Zip';
import fs from 'fs';
import Excel from 'exceljs';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import DocumentService from 'App/Services/DocumentService';
import * as os from 'os';
import { join } from 'path';

class QueryReportService {
  public async run(): Promise<void> {
    const now = DateTime.local().toString();
    const queryReports = await QueryReport.query()
      .where('startDate', '<=', now)
      .andWhere('endDate', '>=', now)
      .andWhere({ isActive: true });
    const startDate = this.getStartDate();
    const endDate = this.getEndDate();
    for (const queryReport of queryReports) {
      try {
        if (this.shouldCronRun(queryReport.cron, startDate, endDate)) {
          await this.runCron(queryReport);
        }
      } catch (error) {
        console.log({ error });
      }
    }
  }

  public async runById(id: string): Promise<void> {
    const queryReport = await QueryReport.find(id);
    if (!queryReport) {
      throw new Error(`Query report with id ${id} not found.`);
    }
    return this.runCron(queryReport);
  }

  private async runCron(queryReport: QueryReport): Promise<void> {
    const password = queryReport.password;
    const result = queryReport.id.startsWith('IOB')
      ? await Database.connection('iob').rawQuery(queryReport.query)
      : await Database.rawQuery(queryReport.query);

    const { subject, text } = await this.renderCron(queryReport);

    let columns = [{ header: 'No data found.' }];
    let data = [];
    if (result.rowCount > 0) {
      columns = Object.keys(result.rows[0]).map((field) => ({ header: field, key: field }));
      data = result.rows;
    }

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet(queryReport.id.toLowerCase());
    worksheet.columns = columns;
    worksheet.addRows(data);
    const buffer = (await workbook.xlsx.writeBuffer()) as Buffer;

    const fileName = `${queryReport.id.toLowerCase()}_${DateTime.local().toFormat('yyyy_MM_dd_HH_mm')}.xlsx`;
    const file = join(os.tmpdir(), fileName);
    const zipFile = await Zip.file({
      inFile: file,
      buffer,
      ...(password && { password }),
    });

    const link = await DocumentService.uploadReportFile(zipFile);

    const emailNotificationOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.QUERY_REPORT,
      email: queryReport.recipients.join(','),
      params: {
        subject,
        text,
        link,
      },
    };

    await EmailQueue.sendInstant(emailNotificationOptions);
    await fs.promises.unlink(zipFile);
  }

  private async renderCron(queryReport: QueryReport): Promise<{ subject: string; text: string }> {
    const subjectTemplate = `_QR_${queryReport.id}_SUBJECT`;
    const textTemplate = `_QR_${queryReport.id}_TEXT`;

    try {
      View.registerTemplate(subjectTemplate, {
        template: queryReport.subject,
      });
    } catch (error) {}
    try {
      View.registerTemplate(textTemplate, {
        template: queryReport.text,
      });
    } catch (error) {}

    const templateParams = {
      date: DateTime.local().toFormat('yyyy-MM-dd'),
      dateTime: DateTime.local().toFormat('yyyy-MM-dd HH:mm'),
      dateTimeObject: DateTime.local(),
    };

    const [subject, text] = await Promise.all([
      View.render(subjectTemplate, templateParams),
      View.render(textTemplate, templateParams),
    ]);
    return { subject, text };
  }

  private getStartDate(): DateTime {
    const date = DateTime.local().minus({ minutes: 3 });
    const minute = Math.floor(date.minute / 3) * 3;
    return date.set({ minute, second: 0, millisecond: 0 });
  }

  private getEndDate(): DateTime {
    const date = DateTime.local().plus({ minutes: 3 });
    const minute = Math.floor(date.minute / 3) * 3;
    return date.set({ minute, second: 0, millisecond: 0 });
  }

  private shouldCronRun(cron: string, startDate: DateTime, endDate: DateTime): boolean {
    const cronExpression = parseExpression(cron, { tz: 'IST' });
    const previous = cronExpression.prev();
    const date = DateTime.fromJSDate(previous.toDate());
    return startDate <= date && date <= endDate;
  }
}

export default new QueryReportService();
