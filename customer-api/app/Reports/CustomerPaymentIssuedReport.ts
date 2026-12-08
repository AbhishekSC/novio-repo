import Database from '@ioc:Adonis/Lucid/Database';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';
import { SpenseDecryptedDataType, SpenseDecryptedDropoffEventDataType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';

type CustomerPaymentCardsIssueResponseType = {
  name: string;
  novio_id: string;
  phone_number: number;
  event_name: string;
  payment_date: string;
  response: SpenseDecryptedDataType;
  aadhaar_expiry_count: number;
  refund_count: number;
};

const vkycStatus: Record<string, unknown> = {
  SUCCESS: 'vKYC Call Completed',
  AGENT_SUCCESS: 'vKYC Agent Success',
  CALL_COMPLETED: 'vKYC Agent Success',
  FAILURE: {
    'VKYC status updated': 'Temporary',
    default: 'Permanent',
  },
};

const defaultValue = '';
export default class CustomerPaymentIssuedReport {
  private logger = new Logger();

  public async generatePaymentIssuedReport(startDate: string, endDate: string): Promise<void> {
    const batchSize = 1000;
    const [{ count: totalCount }] = (await this.getData(startDate, endDate, { countOnly: true })) as CountType[];

    const fileName = `payment_to_card_issued_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    if (totalCount === 0) {
      const row = {
        Name: null,
        'Phone Number': null,
        'novio ID': null,
        'Payment Date': null,
        'Stage 1': null,
        'Stage 2': null,
        'Stage 3': null,
        'Current Webhook': null,
        event_name: null,
        event_code: null,
        event_type: null,
        event_message: null,
        event_status: null,
        Remarks: null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    }

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const reportData = (await this.getData(startDate, endDate, {
        offset,
        batchSize,
      })) as CustomerPaymentCardsIssueResponseType[];
      for (const [index, row] of reportData.entries()) {
        const reportObject = {
          Name: row.name,
          'Phone Number': row.phone_number,
          'Novio ID': row.novio_id,
          'Payment Date': row.payment_date,
          ...this.mappedReportData(row.response, row.refund_count, row.aadhaar_expiry_count),
        };
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(reportObject, readStream, writeStream);
        }
        readStream.push(reportObject);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    await this.sendReport(endDate, link);
  }

  private async sendReport(toDate: string, link: string): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.PAYMENT_CARD_ISSUED_REPORT,
      email: ['munjal@credilio.in', 'rolvy@credilio.in', 'ankit.maurya@credilio.in', 'mohid@credilio.in'],
      params: {
        subject: `Hourly Report - Payment to Card Issued Funnel Report ${toDate}`,
        text: `Attached is the Payment to Card Issued Funnel Report for ${toDate}.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);
  }

  public async getData(
    startDate: string,
    endDate: string,
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
  ): Promise<CustomerPaymentCardsIssueResponseType[] | CountType[]> {
    if (options && options.countOnly) {
      const rawQuery = `WITH latest_events AS (
          SELECT DISTINCT ON (customer_id)
              cstl.customer_id,
              cstl.created_at,
              cstl.event_name
          FROM tbl_customer_spense_timelines AS cstl
          INNER JOIN "tbl_sbm_customer_details" AS scd ON "scd"."customer_id" = "cstl"."customer_id" 
          INNER JOIN  tbl_customers AS c ON scd.customer_id = c.id
          WHERE cstl.event_name IN (
            'BANKING_ONBOARDING_VKYC_BOOKSLOT',
            'BANKING_ONBOARDING_VKYC_ISSUE',
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS}', 
          '${SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE}',
          '${SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE}'
       ) 
          AND cstl.created_at >= '${startDate}'
          AND cstl.created_at <= '${endDate}'
          ORDER BY cstl.customer_id, cstl.created_at DESC
        )
        SELECT COUNT(*) AS count
        FROM latest_events;`;
      const counts = await Database.rawQuery(rawQuery, { connection: 'pg_read' });
      return counts.rows as CountType[];
    }

    const rawQuery = `WITH latest_events AS (
  SELECT DISTINCT ON (customer_id)
      customer_id,
      event_name,
      created_at,
      response
  FROM tbl_customer_spense_timelines
  WHERE event_name IN (
  'BANKING_ONBOARDING_VKYC_BOOKSLOT',
  'BANKING_ONBOARDING_VKYC_ISSUE',
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS}', 
  '${SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE}',
  '${SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE}'
  )
  AND created_at >= '${startDate}'
  AND created_at <= '${endDate}'
ORDER BY customer_id, created_at DESC
),
payment_events AS (
    SELECT DISTINCT ON (customer_id)
        customer_id,
        response -> 'event' ->> 'created_at' AS payment_date
    FROM tbl_customer_spense_timelines
    WHERE event_name = 'BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED'
      AND response -> 'event' -> 'data' ->> 'status' = 'SUCCESS'
    ORDER BY customer_id, created_at DESC
),
  event_counts AS (
    SELECT 
        customer_id,
        COUNT(*) FILTER (WHERE event_name = 'BANKING_ONBOARDING_AADHAAR_EXPIRY') AS aadhaar_expiry_count,
        COUNT(*) FILTER (WHERE event_name = 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS') AS refund_count
    FROM tbl_customer_spense_timelines
    WHERE event_name IN ('BANKING_ONBOARDING_AADHAAR_EXPIRY', 'BANKING_ONBOARDING_PAYMENT_REFUND_STATUS')
    GROUP BY customer_id
  )
SELECT
    c.full_name AS name,
    sbm.mobile AS phone_number,
    c.code AS novio_id,
    le.event_name,
    le.response,
    pe.payment_date::timestamp AS payment_date,
    COALESCE(ec.aadhaar_expiry_count, 0) AS aadhaar_expiry_count,
    COALESCE(ec.refund_count, 0) AS refund_count
  FROM latest_events le
  INNER JOIN tbl_sbm_customer_details sbm ON le.customer_id = sbm.customer_id
  INNER JOIN tbl_customers c ON sbm.customer_id = c.id
  LEFT JOIN payment_events pe ON pe.customer_id = le.customer_id
  LEFT JOIN event_counts ec ON ec.customer_id = le.customer_id
  ORDER BY le.created_at
  OFFSET ${options.offset || 0}
  LIMIT ${options.batchSize || 100};`;
    const response = await Database.rawQuery(rawQuery, { connection: 'pg_read' });
    return response.rows as CustomerPaymentCardsIssueResponseType[];
  }

  private mappedReportData(
    response: SpenseDecryptedDataType,
    refundCount: number,
    aadharExpiredCount: number,
  ): Record<string, unknown> {
    const { name, data } = response.event as SpenseDecryptedDropoffEventDataType;
    const { status, message, code, type } = data;
    const eventStages = this.getEventStageConfig(name, {
      status: status,
      message: message,
      refundCount,
      aadharExpiredCount,
      reason: data.reason,
    });
    return {
      'Stage 1': eventStages.stage1,
      'Stage 2': eventStages.stage2,
      'Stage 3': eventStages.stage3,
      'Current webhook': name,
      event_name: name,
      event_code: code || defaultValue,
      event_type: type || defaultValue,
      event_message: message || defaultValue,
      event_status: status || defaultValue,
    };
  }

  public getEventStageConfig(
    eventName: string,
    {
      status,
      message,
      reason,
      refundCount,
      aadharExpiredCount,
    }: {
      status?: string;
      message?: string;
      reason?: string;
      refundCount: number;
      aadharExpiredCount: number;
    },
  ): { stage1: string; stage2: string; stage3: string } {
    switch (eventName) {
      case SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED:
        return {
          stage1: 'Payment Done',
          stage2: defaultValue,
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SKIPPED:
        return {
          stage1: 'vKYC Skipped',
          stage2: defaultValue,
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP:
        return {
          stage1: 'vKYC Not Initiated',
          stage2: defaultValue,
          stage3: defaultValue,
        };

      case 'BANKING_ONBOARDING_VKYC_BOOKSLOT':
        return {
          stage1: 'vKYC Not Initiated',
          stage2: 'Bookslot',
          stage3: defaultValue,
        };

      case 'BANKING_ONBOARDING_VKYC_ISSUE':
        return {
          stage1: 'vKYC Not Initiated',
          stage2: 'Bookslot',
          stage3: reason || defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_LOCATION_MISMATCH:
        return {
          stage1: 'vKYC Stuck',
          stage2: 'Location Mismatch',
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS:
        return {
          stage1: status === 'FAILURE' ? 'vKYC Failed' : 'vKYC Completed',
          stage2: this.getVkycStatusStage(status || defaultValue, message || defaultValue),
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY:
        return {
          stage1: 'Aadhar Expiry',
          stage2: this.getAadharExpiredStage(aadharExpiredCount),
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS:
        return {
          stage1: 'Refund',
          stage2: this.getRefundStage(refundCount),
          stage3: defaultValue,
        };

      case SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE:
      case SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE:
        return {
          stage1: 'Card Issued',
          stage2: defaultValue,
          stage3: defaultValue,
        };

      default:
        return {
          stage1: defaultValue,
          stage2: defaultValue,
          stage3: defaultValue,
        };
    }
  }

  public getVkycStatusStage(status: string, message: string): string {
    const statusConfig = vkycStatus[status];
    if (typeof statusConfig === 'string') {
      return statusConfig;
    }
    if (statusConfig && status === 'FAILURE') {
      return statusConfig[message as keyof typeof statusConfig] || defaultValue;
    }
    return defaultValue;
  }

  public getRefundStage(refundCount: number): string {
    switch (refundCount) {
      case 1:
        return 'Refund 1';
      case 2:
        return 'Refund 2';
      case 3:
        return 'Refund 3';
      default:
        return defaultValue;
    }
  }

  public getAadharExpiredStage(aadharExpiredCount: number): string {
    switch (aadharExpiredCount) {
      case 0:
        return defaultValue;
      case 1:
        return 'Aadhar Expired 1';
      case 2:
        return 'Aadhar Expired 2';
      case 3:
        return 'Aadhar Expired 3';
      default:
        return 'Aadhar Expired more than 3 attempts';
    }
  }
}
