import { Readable } from 'stream';
import { Transform as json2csvTransform } from 'json2csv';
import path from 'path';
import fs from 'fs';
import ExternalPartnerApiLog from 'App/Models/ExternalPartnerApiLog';
import _ from 'lodash';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';
import Zip from 'App/Utils/Zip';
import { DateTime } from 'luxon';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';

type IdsType = { id: number };

type MtuzoReportType = {
  entity?: ExternalPartnerNameEnum;
  api?: MtuzoStepEnum;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error?: Record<string, any>;
  date?: string;
  offerCode?: string;
  brandCode?: string;
  outletCode?: string;
};

type ThriweReportType = {
  api: MtuzoStepEnum;
  benefitGroupId?: string;
  customerCode?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  previousResponse?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error?: Record<string, any>;
  date?: string;
};

const MtuzoReportFields = ['API', 'Error', 'Offer Code', 'Brand Code', 'Outlet Code', 'Date'];

const ThriweReportFields = [
  'API',
  'Error',
  'Benefit Group Id',
  'Customer Code',
  'Current Response',
  'Previous Response',
  'Date',
];

export default class ExternalPartnerApiErrorLogReport {
  public async getReport(
    fromDate: string,
    toDate: string,
  ): Promise<{ mtuzoFilePath?: string; thriweFilePath?: string }> {
    const mtuzoLogs = await ExternalPartnerApiLog.query()
      .pojo<IdsType>()
      .where({ partnerName: ExternalPartnerNameEnum.MTUZO })
      .whereBetween('createdAt', [fromDate, toDate])
      .select('id');

    const thriweLogs = await ExternalPartnerApiLog.query()
      .pojo<IdsType>()
      .where({ partnerName: ExternalPartnerNameEnum.THRIWE })
      .whereBetween('createdAt', [fromDate, toDate])
      .select('id');

    if (mtuzoLogs.length && thriweLogs.length) {
      const mtuzoFilePath = await this.getMtuzoFilePath(mtuzoLogs);
      const thriweFilePath = await this.getThriweFilePath(thriweLogs);

      return { mtuzoFilePath, thriweFilePath };
    } else if (mtuzoLogs.length) {
      const mtuzoFilePath = await this.getMtuzoFilePath(mtuzoLogs);

      return { mtuzoFilePath };
    } else if (thriweLogs.length) {
      const thriweFilePath = await this.getThriweFilePath(thriweLogs);

      return { thriweFilePath };
    }
    return {};
  }

  private async getMtuzoFilePath(mtuzoLogs: IdsType[]): Promise<string> {
    const mtuzoReadableStream = new Readable({
      objectMode: true,
    });

    const mtuzoJson2csv = new json2csvTransform(
      { fields: MtuzoReportFields },
      { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
    );

    const mtuzoReportFile = fs.createWriteStream(path.join('/', 'tmp', `mtuzo_api_error_log_${Date.now()}.csv`), {
      flags: 'w',
    });

    mtuzoReadableStream.pipe(mtuzoJson2csv).pipe(mtuzoReportFile);
    mtuzoReadableStream._read = function (): void {
      /** */
    };

    const batchSize = 1000;
    const mtuzoBatches = _.chunk(mtuzoLogs, batchSize);
    for (const [, chunk] of mtuzoBatches.entries()) {
      const mtuzoIds = chunk.map((data) => data.id);
      const mtuzoProcessedData = await this.getMtuzoReportData(mtuzoIds);
      for (const data of mtuzoProcessedData) {
        mtuzoReadableStream.push(data);
      }
    }

    mtuzoReportFile.on('finish', () => {
      mtuzoReportFile.close();
    });

    return mtuzoReportFile.path as string;
  }

  private async getThriweFilePath(thriweLogs: IdsType[]): Promise<string> {
    const thriweReadableStream = new Readable({
      objectMode: true,
    });

    const thriweJson2csv = new json2csvTransform(
      { fields: ThriweReportFields },
      { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
    );

    const thriweReportFile = fs.createWriteStream(path.join('/', 'tmp', `thriwe_api_error_log_${Date.now()}.csv`), {
      flags: 'w',
    });

    thriweReadableStream.pipe(thriweJson2csv).pipe(thriweReportFile);
    thriweReadableStream._read = function (): void {
      /** */
    };

    const batchSize = 1000;
    const thriweBatches = _.chunk(thriweLogs, batchSize);
    for (const [, chunk] of thriweBatches.entries()) {
      const thriweIds = chunk.map((data) => data.id);
      const thriweProcessedData = await this.processThriweReportData(thriweIds);
      for (const data of thriweProcessedData) {
        thriweReadableStream.push(data);
      }
    }

    thriweReportFile.on('finish', () => {
      thriweReportFile.close();
    });

    return thriweReportFile.path as string;
  }

  public async sendEmailReport(fromDate: string, toDate: string): Promise<void> {
    const { mtuzoFilePath, thriweFilePath } = await this.getReport(fromDate, toDate);
    if (mtuzoFilePath || thriweFilePath) {
      const reportDate = DateTime.now().toFormat('dd-MM-yyyy');
      let outputFilePath;

      if (mtuzoFilePath && thriweFilePath) {
        outputFilePath = await Zip.multipleFilesInOneZipUsingStreams(
          path.join('/', 'tmp', `external-partner-api-report-${reportDate}.zip`),
          mtuzoFilePath,
          thriweFilePath,
        );

        await fs.promises.unlink(mtuzoFilePath);
        await fs.promises.unlink(thriweFilePath);
      } else if (mtuzoFilePath) {
        outputFilePath = await Zip.multipleFilesInOneZipUsingStreams(
          path.join('/', 'tmp', `external-partner-api-report-${reportDate}.zip`),
          mtuzoFilePath,
        );

        await fs.promises.unlink(mtuzoFilePath);
      } else if (thriweFilePath) {
        outputFilePath = await Zip.multipleFilesInOneZipUsingStreams(
          path.join('/', 'tmp', `external-partner-api-report-${reportDate}.zip`),
          thriweFilePath,
        );

        await fs.promises.unlink(thriweFilePath);
      }
      const emailOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.EXTERNAL_PARTNER_ERROR_LOG_REPORT,
        email: [
          'vipin.joshi@credilio.in',
          'priyanka.maurya@credilio.in',
          // 'sandeep@credilio.in',
          // 'tushar.pilania@credilio.in',
          'munjal@credilio.in',
          'rolvy@credilio.in',
          'bhupen.patil@credilio.in',
          'manoj.chaurasiya@credilio.in',
          'mohid@credilio.in',
          'firoz.khan@credilio.in',
          'sangeet.koli@credilio.in',
        ],
        params: {
          reportDate,
          attachments: [outputFilePath as string],
        },
      };
      await EmailQueue.sendInstant(emailOptions);
      await fs.promises.unlink(outputFilePath as string);
    } else {
      console.log('No External Partner Apis Error Found.');
    }
  }

  private async getMtuzoReportData(ids: number[]): Promise<MtuzoReportType[]> {
    return ExternalPartnerApiLog.query()
      .pojo<MtuzoReportType>()
      .whereIn('id', ids)
      .select(
        `${ExternalPartnerApiLog.queryColumn('apiName')} as API`,
        `${ExternalPartnerApiLog.queryColumn('error')} as Error`,
        `${ExternalPartnerApiLog.queryColumn('offerCode')} as Offer Code`,
        `${ExternalPartnerApiLog.queryColumn('brandCode')} as Brand Code`,
        `${ExternalPartnerApiLog.queryColumn('outletCode')} as Outlet Code`,
        `${ExternalPartnerApiLog.queryColumn('createdAt')} as Date`,
      );
  }

  private async processThriweReportData(ids: number[]): Promise<ThriweReportType[]> {
    return ExternalPartnerApiLog.query()
      .pojo<ThriweReportType>()
      .whereIn(ExternalPartnerApiLog.queryColumn('id'), ids)
      .select([
        `${ExternalPartnerApiLog.queryColumn('apiName')} AS API`,
        `${ExternalPartnerApiLog.queryColumn('benefitGroupId')} AS Benefit Group Id`,
        `${ExternalPartnerApiLog.queryColumn('customerCode')} AS Customer Code`,
        `${ExternalPartnerApiLog.columnName('currentResponse')} AS Current Response`,
        `${ExternalPartnerApiLog.columnName('previousResponse')} AS Previous Response`,
        `${ExternalPartnerApiLog.queryColumn('error')} AS Error`,
        `${ExternalPartnerApiLog.queryColumn('createdAt')} AS Date`,
      ]);
  }
}
