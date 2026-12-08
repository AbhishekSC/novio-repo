import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import DocumentService from 'App/Services/DocumentService';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { DateTime } from 'luxon';

export type CustomerSpenseWebhookEventType = {
  eventName: string;
};

export default class CustomerSpenseWebhookEventMasterReport {
  public async generateCustomerSpenseWebhookEventReport(data: CustomerSpenseWebhookEventType[]): Promise<void> {
    const totalCount = data.length;
    const fileName = `spense_webhook_event_${DateTime.now().toFormat('yyyy_MM_dd')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    if (totalCount === 0) {
      const row = {
        'Event Name': null,
        'Sample Response': null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    } else {
      for (let index = 0; index < data.length; index++) {
        const { eventName } = data[index];
        const customerSpenseTimeline = await CustomerSpenseTimeline.findOneBy({ eventName });

        const reportObject = {
          'Event Name': eventName,
          'Sample Response': customerSpenseTimeline?.response,
        };
        if (index === 0) {
          DocumentService.initiateCSVTransform(reportObject, readStream, writeStream);
        }
        readStream.push(reportObject);
      }
    }
    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendReport(totalCount, link);
  }

  private async sendReport(totalCount: number, link: string): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.SPENSE_WEBHOOK_EVENT,
      email: [
        'kartik.shanker@credilio.in',
        'diptanu.ghosh@credilio.in',
        'abhishek.daware@credilio.in',
        'mohid@credilio.in',
        'priyanka.maurya@credilio.in',
      ],
      params: {
        subject: totalCount === 0 ? 'No new events added in the day' : `${totalCount} new events added in the day`,
        text: `Attached is the new spense webhook events.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }
}
