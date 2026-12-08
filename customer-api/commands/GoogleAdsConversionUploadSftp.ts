import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import Excel from 'exceljs';
import { DateTime } from 'luxon';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import GoogleAdsSftpService from 'App/Libraries/sftp/GoogleAds';
import { join } from 'path';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import GoogleAdsConversionsEventLog from 'App/Models/GoogleAdsConversionsEventLog';
import { CountType } from 'Contracts/types/Core';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import crypto from 'crypto';
import Database from '@ioc:Adonis/Lucid/Database';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import { LenderEnum } from 'Contracts/enums/Lender';

type GoogleAdsConversionRecord = {
  gclId: string;
  eventName: string;
  conversionValue: number;
  createdAt: DateTime;
  customerId: number;
  lenderId: LenderEnum;
  dcbEmail?: string;
  dcbMobile?: string;
  sbmEmail?: string;
  sbmMobile?: string;
};

export default class GoogleAdsConversionUploadSftp extends BaseCommand {
  public static commandName = 'google-ads:conversion-upload-sftp';

  public static description = 'Generates Google Ads conversion upload reports and uploads to SFTP';

  @flags.string({ description: 'From Date' })
  public from: string;

  @flags.string({ description: 'To Date' })
  public to: string;

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    let startDate = DateTime.now().minus({ days: 4 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const [{ count: totalCount }] = await GoogleAdsConversionsEventLog.query()
      .whereBetween(GoogleAdsConversionsEventLog.columnName('createdAt'), [startDate, endDate])
      .count('* as count')
      .pojo<CountType>();

    if (totalCount === 0) {
      this.logger.info('No conversion events found for the specified date range');
      this.logger.info('PROCESS STOPPED!!!');
      process.exit();
    }

    try {
      const { localPath, rowCount } = await this.generatePath(startDate, endDate);
      if (rowCount > 0) {
        await this.uploadToSftp(localPath);
      } else {
        this.logger.info('Skipping upload as no data was found');
      }
      fs.unlinkSync(localPath);
    } catch (error) {
      this.logger.error(`Error processing Google Ads conversion upload: ${error.message}`);
    }
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }

  private async generatePath(startDate: string, endDate: string): Promise<{ localPath: string; rowCount: number }> {
    const googleAdsConversions = await GoogleAdsConversionsEventLog.query()
      .pojo<GoogleAdsConversionRecord>()
      .select(
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('gclId')} as "gclId"`),
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('eventName')} as "eventName"`),
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('conversionValue')} as "conversionValue"`),
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('createdAt')} as "createdAt"`),
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('customerId')} as "customerId"`),
        Database.raw(`${GoogleAdsConversionsEventLog.queryColumn('lenderId')} as "lenderId"`),
        Database.raw(`${DcbCustomerDetail.queryColumn('email')} as "dcbEmail"`),
        Database.raw(`${DcbCustomerDetail.queryColumn('mobile')} as "dcbMobile"`),
        Database.raw(`${SbmCustomerDetail.queryColumn('email')} as "sbmEmail"`),
        Database.raw(`${SbmCustomerDetail.queryColumn('mobile')} as "sbmMobile"`),
      )
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerDetail.queryColumn('customerId'),
        GoogleAdsConversionsEventLog.queryColumn('customerId'),
      )
      .leftJoin(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('customerId'),
        GoogleAdsConversionsEventLog.queryColumn('customerId'),
      )
      .whereBetween(GoogleAdsConversionsEventLog.queryColumn('createdAt'), [startDate, endDate])
      .orderBy(GoogleAdsConversionsEventLog.queryColumn('createdAt'), 'asc');
    let data: Record<string, unknown>[] = [];
    let columns = [{ header: 'No data found.' }];

    if (googleAdsConversions.length > 0) {
      data = await Promise.all(
        googleAdsConversions.map(async (record) => {
          return this.dataFormat(record);
        }),
      );
    }

    if (data.length > 0) {
      columns = Object.keys(data[0]).map((field) => ({ header: field, key: field }));
    }

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('google_ads_conversions');
    worksheet.columns = columns;
    worksheet.addRows(data);

    const fileName = `google_ads_conversions.csv`;
    const file = join(os.tmpdir(), fileName);
    await workbook.csv.writeFile(file);
    return { localPath: file, rowCount: data.length };
  }

  private normalizeEmail(email: string): string {
    const [local, domain] = email.trim().toLowerCase().split('@');
    let localPart = local.split('+')[0];
    if (domain === 'gmail.com') {
      localPart = localPart.replace(/\./g, '');
    }
    return `${localPart}@${domain}`;
  }

  private hashEmail(email: string): string {
    return crypto.createHash('sha256').update(this.normalizeEmail(email)).digest('hex');
  }

  private hashPhone(phone: string): string {
    return crypto.createHash('sha256').update(phone.replace(/\s|-/g, '')).digest('hex');
  }

  private async dataFormat(googleAdsConversionsEventLog: GoogleAdsConversionRecord): Promise<Record<string, unknown>> {
    return {
      'Google Click ID': googleAdsConversionsEventLog.gclId,
      'Conversion Name': googleAdsConversionsEventLog.eventName,
      'Conversion Time': googleAdsConversionsEventLog.createdAt,
      Email:
        googleAdsConversionsEventLog.lenderId === LenderEnum.DCB_NOVIO
          ? this.hashEmail(googleAdsConversionsEventLog?.dcbEmail || '')
          : this.hashEmail(googleAdsConversionsEventLog?.sbmEmail || ''),
      'Phone Number':
        googleAdsConversionsEventLog.lenderId === LenderEnum.DCB_NOVIO
          ? this.hashPhone(googleAdsConversionsEventLog?.dcbMobile?.toString() || '')
          : this.hashPhone(googleAdsConversionsEventLog?.sbmMobile?.toString() || ''),
      'Conversion Value': googleAdsConversionsEventLog.conversionValue,
      'Currency Code': 'INR',
    };
  }

  private async uploadToSftp(localPath: string, retry = 0): Promise<void> {
    const remoteDir = `credilio`;
    const fileName = path.basename(localPath);
    const remoteFilePath = `${remoteDir}/${fileName}`;

    try {
      const exists = await GoogleAdsSftpService.exists(remoteDir);
      if (!exists) {
        await GoogleAdsSftpService.createDirectory(remoteDir);
      }
      await GoogleAdsSftpService.uploadFile({
        localFilePath: localPath,
        remoteFilePath,
      });

      await MonitoringService.logMetric({
        code: MonitoringCode.GOOGLE_ADS_SFTP_UPLOAD,
        status: 'success',
        payload: { fileName, attempt: retry + 1 },
      });

      this.logger.success(`Uploaded ${fileName} to SFTP`);
    } catch (error) {
      await MonitoringService.logMetric({
        code: MonitoringCode.GOOGLE_ADS_SFTP_UPLOAD,
        status: 'error',
        error: { error },
        payload: { fileName, attempt: retry + 1 },
      });
      if (retry < 2) {
        this.logger.info(`Retrying upload for ${fileName} (attempt ${retry + 1})`);
        setTimeout(() => this.uploadToSftp(localPath, retry + 1), 5000);
      } else {
        this.logger.error(`Exceeded maximum retry attempts for ${fileName}`);
      }
    }
  }
}
