import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import DcbEarnedRewardsQueue from 'App/Queues/DcbEarnedRewardsQueue';
import FileLog from 'App/Models/FileLog';
import { DcbFileTypeEnum, FileSourceEnum, DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';
import path from 'path';
import fs from 'fs';
import DcbSftpService from 'App/Libraries/sftp/DCB';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailReportTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import {
  FileIngestionErrorTypeEnum,
  FileIngestionErrorTypeLabels,
  FileIngestionErrorTypeDescriptions,
} from 'Contracts/enums/FileIngestion';

export default class DcbEarnedRewardsProcess extends BaseCommand {
  public static commandName = 'dcb:earned-rewards-process';

  public static description = 'Upload and process DCB earned rewards file';

  @flags.string({ description: 'Full path to the earn rewards Excel file' })
  public filePath: string;

  @flags.string({ description: 'Reporting date (yyyy-MM-dd). Defaults to yesterday' })
  public date: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  private static readonly NOTIFICATION_EMAILS = [
    'kartik.shanker@credilio.in',
    'munjal@credilio.in',
    'amrita.jagtap@credilio.in',
    'rolvy@credilio.in',
    'priyanka.maurya@credilio.in',
    'tech.support@credilio.in',
  ];

  public async run(): Promise<void> {
    let reportingDate: Date;
    if (this.date) {
      const parsedDate = DateTime.fromFormat(this.date, 'yyyy-MM-dd');
      if (!parsedDate.isValid) {
        this.logger.error(`Invalid date format: ${this.date}. Use yyyy-MM-dd format`);
        process.exit(1);
      }
      reportingDate = parsedDate.toJSDate();
    } else {
      reportingDate = DateTime.now().minus({ days: 1 }).toJSDate();
    }

    // Use reporting date for default file name (previous day's file)
    const reportingDateFormatted = DateTime.fromJSDate(reportingDate).toFormat('yyyy-MM-dd');
    this.filePath = this.filePath ?? `rewards_${reportingDateFormatted}.xlsx`;
    let localPath = '';
    try {
      localPath = await DcbSftpService.downloadFile({ remoteFilePath: this.filePath });

      if (!localPath) {
        await this.sendErrorEmail({
          fileName: this.filePath,
          reportingDate,
          errorType: FileIngestionErrorTypeEnum.FILE_NOT_FOUND,
          errorMessage: `File not found on SFTP server: ${this.filePath}`,
        });
        this.logger.error(`File not found on SFTP: ${this.filePath}`);
        process.exit(1);
      }

      const fileName = path.basename(localPath);

      const uniqueFileName = `${Utils.uniqueString()}.xlsx`;
      const formattedDate = DateTime.fromJSDate(reportingDate).toFormat('yyyy-MM-dd');
      const s3Path = `dcb-rewards-earned/${formattedDate}-${uniqueFileName}`;

      const document = await DocumentService.uploadFileFromLocalPath({
        localFilePath: localPath,
        s3Path,
        type: 'DCB_EARN_REWARDS',
        meta: { originalFileName: fileName },
      });

      const fileLog = await FileLog.validateCreate({
        documentId: document.id,
        reportingDate: DateTime.fromJSDate(reportingDate),
        fileType: DcbFileTypeEnum.EARN,
        source: FileSourceEnum.DCB,
        status: DcbFileStatusEnum.DOWNLOADED,
        fileName,
        filePath: s3Path,
      });

      await DcbEarnedRewardsQueue.send({
        documentId: document.id,
        fileLogId: fileLog.id,
        reportingDate,
      });
      await fs.promises.unlink(localPath);

      this.logger.info(`File ${fileName} successfully queued for processing (fileLogId: ${fileLog.id})`);
      process.exit(0);
    } catch (error) {
      if (localPath) {
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        await fs.promises.unlink(localPath).catch(() => {});
      }

      // Categorize the SFTP error for better understanding
      const { errorType, errorMessage } = DcbSftpService.categorizeSftpError(error, this.filePath);

      // Send error email with categorized error
      await this.sendErrorEmail({
        fileName: this.filePath,
        reportingDate,
        errorType,
        errorMessage,
      });

      this.logger.error(`Error: ${error.message}`);
      process.exit(1);
    }
  }

  private async sendErrorEmail(options: {
    fileName: string;
    reportingDate: Date;
    errorType: FileIngestionErrorTypeEnum;
    errorMessage: string;
  }): Promise<void> {
    try {
      const errorDescription = FileIngestionErrorTypeDescriptions[options.errorType];

      const emailOptions: EmailQueueOptions = {
        template: EmailReportTemplateEnum.DCB_EARN_REWARDS_PROCESSING_REPORT,
        email: DcbEarnedRewardsProcess.NOTIFICATION_EMAILS,
        params: {
          subject: `DCB Earn Rewards Processing Failed - ${options.fileName}`,
          fileName: options.fileName,
          reportingDate: DateTime.fromJSDate(options.reportingDate).toFormat('dd-MM-yyyy'),
          status: 'error',
          processingStatus: DcbFileStatusEnum.FAILED,
          errorType: options.errorType,
          errorTypeLabel: FileIngestionErrorTypeLabels[options.errorType],
          errorMessage: options.errorMessage,
          errorDescription,
          errorDetails: null,
          totalRecords: 0,
          validRecords: 0,
          invalidRecords: 0,
          processedRecords: 0,
          errorRecords: 0,
          pendingRecords: 0,
          processedAt: 'N/A',
          errorAt: DateTime.local().toFormat('dd-MM-yyyy HH:mm:ss'),
          attachments: [],
        },
      };

      await EmailQueue.sendInstant(emailOptions);
    } catch (emailError) {
      this.logger.error(`Failed to send error email: ${emailError.message}`);
    }
  }
}
