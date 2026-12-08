import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Excel from 'exceljs';
import os from 'os';
import path from 'path';
import fs from 'fs';
import Utils from 'App/Utils/Utils';
import DocumentService from 'App/Services/DocumentService';
import FileLog from 'App/Models/FileLog';
import DcbEarnedRewardsQueue from 'App/Queues/DcbEarnedRewardsQueue';
import { DcbFileTypeEnum, FileSourceEnum, DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';

// Reproduces DcbEarnedRewardsProcess (commands/DcbEarnedRewardsProcess.ts) for
// local end-to-end testing WITHOUT touching DCB Bank's real SFTP server.
// Builds the same xlsx shape, uploads it the same way, creates the same
// FileLog row, then hands off to the exact same DcbEarnedRewardsQueue the
// real command uses — everything downstream (parse, Kafka publish to
// reward-service, ACK consumer, completion email) runs identically.
export default class ScratchDcbEarnTest extends BaseCommand {
  public static commandName = 'scratch:dcb-earn-test';

  public static description = 'Build + process a local DCB earn-rewards test file end to end';

  @flags.string({ description: 'entityId of a real tbl_dcb_customer_details row to credit' })
  public entityId: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const entityId = this.entityId ?? 'dcb-1-CRE-373-Z6aAIJ';
    const reportingDate = DateTime.now().minus({ days: 1 });

    const workbook = new Excel.Workbook();
    const sheet = workbook.addWorksheet('Earn');
    sheet.columns = [
      { header: 'Transaction ID', key: 'transactionId' },
      { header: 'Entity ID', key: 'entityId' },
      { header: 'From Date', key: 'fromDateTime' },
      { header: 'To Date', key: 'toDateTime' },
      { header: 'Points Earned', key: 'pointsEarned' },
      { header: 'Date of Reporting', key: 'reportingDate' },
    ];

    const dateStr = reportingDate.toFormat('yyyy-MM-dd');
    // Row 1: valid — last 6 chars of Transaction ID must be numeric.
    sheet.addRow({
      transactionId: 'DCBE000123',
      entityId,
      fromDateTime: dateStr,
      toDateTime: dateStr,
      pointsEarned: 25,
      reportingDate: dateStr,
    });
    // Row 2: deliberately invalid (missing Entity ID) — mirrors the
    // "Total: 2, Valid: 1" pattern you want to confirm the file-level
    // validation + per-row skip logic is actually exercised, not just the
    // happy path.
    sheet.addRow({
      transactionId: 'DCBE000124',
      entityId: '',
      fromDateTime: dateStr,
      toDateTime: dateStr,
      pointsEarned: 10,
      reportingDate: dateStr,
    });

    const fileName = `test_dcb_earn_${Utils.uniqueString()}.xlsx`;
    const localPath = path.join(os.tmpdir(), fileName);
    await workbook.xlsx.writeFile(localPath);

    const s3Path = `dcb-rewards-earned/${dateStr}-${Utils.uniqueString()}.xlsx`;
    const document = await DocumentService.uploadFileFromLocalPath({
      localFilePath: localPath,
      s3Path,
      type: 'DCB_EARN_REWARDS',
      meta: { originalFileName: fileName },
    });

    const fileLog = await FileLog.validateCreate({
      documentId: document.id,
      reportingDate,
      fileType: DcbFileTypeEnum.EARN,
      source: FileSourceEnum.DCB,
      status: DcbFileStatusEnum.DOWNLOADED,
      fileName,
      filePath: s3Path,
    });

    await DcbEarnedRewardsQueue.send({
      documentId: document.id,
      fileLogId: fileLog.id,
      reportingDate: reportingDate.toJSDate(),
    });

    await fs.promises.unlink(localPath).catch(() => {});

    this.logger.info(`Queued fileLogId=${fileLog.id} documentId=${document.id} entityId=${entityId}`);
    this.logger.info(
      `Poll: select * from tbl_dcb_earned_rewards_queue_logs where id = (select dcb_earned_rewards_queue_log_id from tbl_dcb_earned_rewards_rows where file_log_id = ${fileLog.id} limit 1);`,
    );
    process.exit(0);
  }
}
