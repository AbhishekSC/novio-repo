import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DocumentService from './DocumentService';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import Admin from 'App/Models/Admin';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { SuccessType } from 'Contracts/types/Core';
import { PromotionalCoinBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';
import Excel from 'exceljs';
import { DateTime } from 'luxon';
import os from 'os';
import path from 'path';

export const promotionalCoinsLogHeadersMapping: Record<string, string> = {
  Source: 'source',
  'Customer ID': 'customerCode',
  'Mobile Number': 'mobileNumber',
  'Reward Points': 'rewardPoints',
  'Expiry Date': 'endDate',
  'Display Message': 'displayMessage',
  Remark: 'response',
};

class AdminPromotionalCoinService {
  public async storePromotionalCoins(ctx: HttpContextContract): Promise<SuccessType> {
    const admin = await Admin.find(ctx.auth?.user?.id);
    if (!admin || admin.roleId !== AdminRolesEnum.PRODUCT) {
      throw new UnProcessableException('Unauthorized access');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload a valid file.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `promotional-coins/${fileName}`;

    const data = {
      request: ctx.request,
      type: PromotionalCoinBatchUpdateTypeEnum.PROMOTIONAL_COIN,
      fileName,
      filePath,
      user: ctx.auth.user,
      fileExtensions: ['xlsx'],
      doNotDeleteTmpFile: true,
    };

    const document = await DocumentService.uploadFile(data);

    if (!document) {
      throw new UnProcessableException('An error occurred during file upload');
    }

    Event.emit('upload:promotional-coins', {
      documentId: document.id,
      adminId: ctx.auth.user.id,
    });

    return { success: true };
  }

  public async showPromotionalCoinLogs(payload: { limit?: number; page?: number }): Promise<PromotionalCoinQueueLog[]> {
    return PromotionalCoinQueueLog.query()
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(payload.page || 1, payload.limit);
  }

  public async downloadPromotionalCoinDocument(
    promotionalCoinsLogId: number,
  ): Promise<{ filePath: string; fileName: string }> {
    const promotionalCoinQueueLog = await PromotionalCoinQueueLog.find(promotionalCoinsLogId);
    if (!promotionalCoinQueueLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!promotionalCoinQueueLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const data = await PromotionalCoinUpdateRow.findManyBy({ logId: promotionalCoinQueueLog.id });

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    const promotionalCoinsLogHeader = [];
    for (const key of Object.keys(promotionalCoinsLogHeadersMapping)) {
      promotionalCoinsLogHeader.push({ header: key, key: promotionalCoinsLogHeadersMapping[key] });
    }
    worksheet.columns = promotionalCoinsLogHeader;

    data.forEach((values) => {
      worksheet.addRow(values?.toObject());
    });

    const fileName = `Promotional_Coins_log-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.xlsx`;
    const filePath = path.join(os.tmpdir(), `${fileName}`);
    await workbook.xlsx.writeFile(filePath);

    return {
      filePath,
      fileName,
    };
  }
}

export default new AdminPromotionalCoinService();
