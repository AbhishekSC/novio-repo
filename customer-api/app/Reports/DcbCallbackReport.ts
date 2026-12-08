import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import Database from '@ioc:Adonis/Lucid/Database';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import DcbTimeline from 'App/Models/DcbTimeline';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

interface DcbQueryResult {
  customer_id: string;
  code: string;
  mobile: number;
  full_name: string;
  event_name: string | null;
  event_code: string | null;
  event_type: string;
  event_message: string;
  event_status: string | null;
  response: string;
  status: string | null;
  sub_status: string | null;
  create_date: string;
  create_time: string;
  is_last: string;
  dcb_spense_user_id: string | null;
}

export default class DcbCallbackReports {
  private logger = new Logger();

  public async generateDCBCallbackReport(startDate: string, endDate: string): Promise<void> {
    const batchSize = 20000;
    const [{ count: totalCount }] = (await this.getData(startDate, endDate, { countOnly: true })) as CountType[];
    this.logger.log(`Total DCB rows to process: ${totalCount}`);
    const fileName = `dcb_callback_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;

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
        Response: null,
        Status: null,
        'Sub Status': null,
        'Created Date': null,
        'Created Time': null,
        'Is Last': null,
        'DCB Spense User ID': null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    }

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const dcbData = (await this.getData(startDate, endDate, { offset, batchSize })) as Record<string, unknown>[];
      for (const [index, object] of dcbData.entries()) {
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(object, readStream, writeStream);
        }
        readStream.push(object);
        this.logger.logUpdate(`DCB PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendReport(startDate, endDate, link);
  }

  private async sendReport(fromDate: string, toDate: string, link: string): Promise<void> {
    const startDate = DateTime.fromISO(fromDate?.replace(' ', 'T'));
    const endDate = DateTime.fromISO(toDate?.replace(' ', 'T'));
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.DCB_CALLBACK_REPORT,
      email: [
        'vipin.joshi@credilio.in',
        'priyanka.maurya@credilio.in',
        'kartik.shanker@credilio.in',
        'bharat.sargar@credilio.in',
        'munjal@credilio.in',
        'pradeep.saroj@credilio.in',
        'diptanu.ghosh@credilio.in',
        'aman.yadav@credilio.in',
        'pawan.pandey@credilio.in',
        'amrita.jagtap@credilio.in',
        'ankita.kamal@credilio.in',
        'shubham.shahir@credilio.in',
        'akshay.suryavanshi@credilio.in',
        'mohid@credilio.in',
        'abhishek.daware@credilio.in',
      ],
      params: {
        subject: `DCB Callback Report - from ${startDate.toFormat('dd-MM-yyyy')} to ${endDate.toFormat('dd-MM-yyyy')}`,
        text: `Attached is the DCB Callback Report for ${startDate.toFormat('dd-MM-yyyy')}.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }

  public async getData(
    startDate: string,
    endDate: string,
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
  ): Promise<DcbQueryResult[] | CountType[]> {
    const baseQuery = DcbTimeline.query()
      .leftJoin(Customer.table, Customer.queryColumn('id'), DcbTimeline.queryColumn('customerId'))
      .leftJoin(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('customerId'),
        DcbTimeline.queryColumn('customerId'),
      )
      .whereLike(`${DcbTimeline.queryColumn('eventName')}`, 'BANKING_ONBOARDING%')
      .andWhereBetween(`${DcbTimeline.queryColumn('createdAt')}`, [startDate, endDate]);

    if (options && options.offset !== undefined && options.batchSize && !options.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }
    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<DcbQueryResult>()
          .leftJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
          .select([
            Database.raw(`CONCAT('#', ${DcbTimeline.queryColumn('customerId')}) as customer_id`),
            `${Customer.queryColumn('code')} as code`,
            `${Mobile.queryColumn('mobile')} as mobile`,
            `${Customer.queryColumn('fullName')} as full_name`,
            `${DcbCustomerDetail.queryColumn('dcbSpenseUserId')} as dcb_spense_user_id`,
            `${DcbTimeline.queryColumn('eventName')} as event_name`,
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'code' as event_code`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' as event_type`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'message' as event_message`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'status' as event_status`),
            Database.raw(`Substring((${DcbTimeline.queryColumn('response')}) :: text, 1, 32767) as response`),
            `${DcbTimeline.queryColumn('status')} as  status`,
            `${DcbTimeline.queryColumn('subStatus')} as sub_status`,
            Database.raw(`To_char(${DcbTimeline.queryColumn('createdAt')} + '5:30', 'DD/MM/YYYY' ) as create_date`),
            Database.raw(`To_char(${DcbTimeline.queryColumn('createdAt')} + '5:30', 'HH12:MI:SS PM' ) as create_time`),
            Database.raw(
              `CASE WHEN Row_number() over (PARTITION BY ${DcbTimeline.queryColumn(
                'customerId',
              )} ORDER BY ${DcbTimeline.queryColumn('createdAt')} DESC) = 1 THEN 'TRUE' ELSE 'FALSE' END as is_last`,
            ),
          ])
          .orderByRaw(`COALESCE(${DcbTimeline.queryColumn('id')}) DESC`);
  }
}
