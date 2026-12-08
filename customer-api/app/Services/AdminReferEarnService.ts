import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DocumentService from './DocumentService';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import Admin from 'App/Models/Admin';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { SuccessType } from 'Contracts/types/Core';
import { ReferEarnPayoutBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { DateTime } from 'luxon';
import ReferEarnRewardQueueLog from 'App/Models/ReferEarnRewardQueueLog';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';
import { ReferEarnRewardKeyMapping } from 'App/Queues/ReferEarnRewardQueue';
import path from 'path';
import os from 'os';
import fs from 'fs';

export const referEarnRewardQueueLogHeadersMapping: Record<string, string> = {
  Id: 'referralTransactionId',
  'VPA ID': 'vpaId',
  'Novio ID': 'novioId',
  'Mobile No': 'mobileNumber',
  Name: 'name',
  Type: 'type',
  'Referee Novio ID': 'refereeNovioId',
  'Card Issued Date': 'cardIssuedDate',
  Lender: 'lender',
  'FD Amount': 'fdAmount',
  'Campaign Name': 'campaignName',
  'Payment Amount': 'paymentAmount',
  'Payment Status': 'paymentStatus',
  'Payment Date': 'paymentDate',
  UTR: 'utr',
  Remark: 'response',
  Comment: 'comment',
};

class AdminReferEarnService {
  public async storeReferEarnPayoutFile(ctx: HttpContextContract): Promise<SuccessType> {
    const admin = await Admin.find(ctx.auth?.user?.id);
    if (!admin || admin.roleId !== AdminRolesEnum.FINANCE) {
      throw new UnProcessableException('Unauthorized access');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload a valid file.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `refer-earn-payout/${fileName}`;

    const data = {
      request: ctx.request,
      type: ReferEarnPayoutBatchUpdateTypeEnum.REFER_EARN_PAYOUT,
      fileName,
      filePath,
      user: ctx.auth.user,
      fileExtensions: ['csv'],
      doNotDeleteTmpFile: true,
    };

    const document = await DocumentService.uploadFile(data);

    if (!document) {
      throw new UnProcessableException('An error occurred during file upload');
    }

    Event.emit('upload:refer-earn-reward', {
      documentId: document.id,
      adminId: ctx.auth.user.id,
    });

    return { success: true };
  }

  public async showReferEarnPayoutLogs(payload: { limit?: number; page?: number }): Promise<ReferEarnRewardQueueLog[]> {
    return ReferEarnRewardQueueLog.query()
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(payload.page || 1, payload.limit);
  }

  public async downloadReferEarnPayoutDocument(
    referEarnRewardQueueLogId: number,
  ): Promise<{ filePath: string; fileName: string }> {
    const referEarnRewardQueueLog = await ReferEarnRewardQueueLog.find(referEarnRewardQueueLogId);
    if (!referEarnRewardQueueLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!referEarnRewardQueueLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const data = await ReferEarnRewardRow.findManyBy({ referEarnRewardQueueId: referEarnRewardQueueLog.id });

    const modelKeyToHeader = Object.fromEntries(
      Object.entries(ReferEarnRewardKeyMapping).map(([header, key]) => [key, header]),
    );
    const csvHeaders = Object.keys(ReferEarnRewardKeyMapping);
    const csvData = data.map((row) => {
      const obj = row.toObject();
      const csvRow: Record<string, unknown> = {};
      for (const [modelKey, value] of Object.entries(obj)) {
        const header = modelKeyToHeader[modelKey];
        if (header) {
          csvRow[header] = modelKey === 'referralTransactionId' ? `#${value}` : value;
        }
      }
      return csvRow;
    });
    const csv = Utils.jsonToCsv(csvHeaders, csvData);

    const fileName = `Refer_Earn_Reward_log-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.csv`;
    const filePath = path.join(os.tmpdir(), `${fileName}`);
    fs.writeFileSync(filePath, csv);

    return {
      filePath,
      fileName,
    };
  }
}

export default new AdminReferEarnService();
