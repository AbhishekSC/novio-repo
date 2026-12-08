import { BaseCommand } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import Excel from 'exceljs';
import { DateTime } from 'luxon';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import SbmSftpService from 'App/Libraries/sftp/SBM';
import QueryReport from 'App/Models/QueryReport';
import Zip from 'App/Utils/Zip';
import { join } from 'path';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

const SbmVkyQueryReporId = [
  'SBM_VKYC_NOT_ATTEMPTED_AADHAR_NOT_EXPIRED',
  'SBM_VKYC_NOT_ATTEMPTED_AADHAR_EXPIRED',
  'SBM_VKYC_ATTEMPTED_AADHAR_EXPIRED',
  'SBM_VKYC_ATTEMPTED_AADHAR_NOT_EXPIRED',
];

export default class SbmVkycCallingReportUploadSftp extends BaseCommand {
  public static commandName = 'sbm:vkyc-calling-report-upload-sftp';

  public static description = 'Generates SBM VKYC calling reports and uploads to SFTP or sends via email';

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const queryReports = await QueryReport.query()
      .whereIn(QueryReport.columnName('id'), SbmVkyQueryReporId)
      .orderBy(QueryReport.columnName('createdAt'));

    if (queryReports.length === 0) {
      this.logger.error('No query reports found for the specified IDs');
      process.exit();
    } else {
      for (const queryReport of queryReports) {
        try {
          const { localPath, rowCount } = await this.generateReport(queryReport);
          if (rowCount > 0) {
            await this.uploadToSftp(localPath);
          } else {
            this.logger.info(`Skipping upload for ${queryReport.id} as no data was found`);
          }
          fs.unlinkSync(localPath);
        } catch (error) {
          this.logger.error(`Error processing report ${queryReport.id}: ${error.message}`);
        }
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }

  private async generateReport(queryReport: QueryReport): Promise<{ localPath: string; rowCount: number }> {
    const result = await Database.rawQuery(queryReport.query);
    let columns = [{ header: 'No data found.' }];
    let data: Record<string, unknown>[] = [];
    const password = queryReport.password;
    if (result.rowCount > 0) {
      columns = Object.keys(result.rows[0]).map((field) => ({ header: field, key: field }));
      data = result.rows;
    }

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet(queryReport.id.toLowerCase());
    worksheet.columns = columns;
    worksheet.addRows(data);
    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;

    const fileName = `${queryReport.id.toLowerCase()}_${DateTime.local().toFormat('yyyy_MM_dd_HH_mm')}.xlsx`;
    const file = join(os.tmpdir(), fileName);
    const zipFile = await Zip.file({
      inFile: file,
      buffer,
      ...(password && { password }),
    });

    return { localPath: zipFile, rowCount: result.rowCount || 0 };
  }

  private async uploadToSftp(localPath: string, retry = 0): Promise<void> {
    const timestamp = DateTime.local().toFormat('yyyy_MM_dd');
    const remoteDir = `vkyc_calling_reports/${timestamp}`;

    const fileName = path.basename(localPath);
    const remoteFilePath = `${remoteDir}/${fileName}`;

    try {
      const exists = await SbmSftpService.exists(remoteDir);
      if (!exists) {
        await SbmSftpService.createDirectory(remoteDir);
      }
      await SbmSftpService.uploadFile({
        localFilePath: localPath,
        remoteFilePath,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.SBM_VKYC_SFTP_UPLOAD,
        payload: { fileName, retry: retry + 1 },
        status: 'success',
      });
      this.logger.success(`Uploaded ${fileName} to SFTP`);
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.SBM_VKYC_SFTP_UPLOAD,
        payload: { fileName, retry: retry + 1 },
        status: 'error',
        error: { error },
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
