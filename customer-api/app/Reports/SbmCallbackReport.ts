import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import Utils from 'App/Utils/Utils';
import SpenseCallbackService from 'App/Services/Clickhouse/SpenseCallbackService';

export default class SbmCallbackReports {
  private logger = new Logger();

  public async generateSBMCallbackReport(startDate: string, endDate: string): Promise<void> {
    const batchSize = 20000;
    const totalCount = await SpenseCallbackService.getSbmCallbackReportCount(startDate, endDate);
    this.logger.log(`Total rows to process: ${totalCount}`);
    const fileName = `sbm_callback_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    if (totalCount === 0) {
      const row = {
        'Customer ID': null,
        Code: null,
        Mobile: null,
        'Full Name': null,
        'Event Name': null,
        'Event Code': null,
        'Event Type': null,
        'Event Message': null,
        'Event Status': null,
        'Bureau Band': null,
        Response: null,
        Status: null,
        'Sub Status': null,
        'Created Date': null,
        'Created Time': null,
        'Is Last': null,
        'Credilio Lead ID': null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    }

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const spenseData = await SpenseCallbackService.getSbmCallbackReport(startDate, endDate, {
        offset,
        limit: batchSize,
      });
      for (const [index, object] of spenseData.entries()) {
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(object, readStream, writeStream);
        }
        readStream.push(object);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendReport(startDate, endDate, link);
  }

  private async sendReport(fromDate: string, toDate: string, link: string): Promise<void> {
    const startDate = DateTime.fromISO(fromDate?.replace(' ', 'T'));
    const endDate = DateTime.fromISO(toDate?.replace(' ', 'T'));
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.SBM_CALLBACK_REPORT,
      email: [
        'kartik.shanker@credilio.in',
        'bharat.sargar@credilio.in',
        'munjal@credilio.in',
        'pradeep.saroj@credilio.in',
        'diptanu.ghosh@credilio.in',
        'pawan.pandey@credilio.in',
        'amrita.jagtap@credilio.in',
        'ankita.kamal@credilio.in',
        'akshay.suryavanshi@credilio.in',
        'mohid@credilio.in',
        'abhishek.daware@credilio.in',
        'mrunmayi.walavalkar@credilio.in',
        'tanmay.tamboli@credilio.in',
        'priyanka.maurya@credilio.in',
        'prasanna.kotian@credilio.in',
        'faisal.shaikh@credilio.in',
        'shraddha.makwana@credilio.in',
      ],
      params: {
        subject: `SBM Callback Report - from ${startDate.toFormat('dd-MM-yyyy')} to ${endDate.toFormat('dd-MM-yyyy')}`,
        text: `Attached is the SBM Callback Report for ${startDate.toFormat('dd-MM-yyyy')}.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }
}
