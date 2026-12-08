import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DocumentService from './DocumentService';
import Event from '@ioc:Adonis/Core/Event';
import BatchUpdate from 'App/Models/BatchUpdate';
import Utils from 'App/Utils/Utils';
import LenderMisBatchUpdateRowService from './LenderMisBatchUpdateRowService';
import Admin from 'App/Models/Admin';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { LenderEnum } from 'Contracts/enums/Lender';

class LenderMisBatchUpdateService {
  public async misBatchUpdate(ctx: HttpContextContract): Promise<BatchUpdate> {
    const admin = await Admin.find(ctx.auth?.user?.id);
    if (!admin || admin.roleId !== AdminRolesEnum.PRODUCT) {
      throw new UnProcessableException('You are not allowed to upload MIS');
    }

    const request = ctx.request;
    const lenderId = LenderEnum.CREDILIO_GILD;
    const excelFile = request.file('file');
    const documentType = LenderMisBatchUpdateTypeEnum.LENDER_MIS;

    if (!excelFile) {
      throw new UnProcessableException('Please upload a valid Excel file.');
    }

    const fileName = `${Utils.uniqueString()}.${excelFile.extname}`;
    const filePath = `batch-update/${fileName}`;
    const data = {
      request: ctx.request,
      fileName,
      filePath,
      user: ctx.auth.user,
      type: documentType,
      lender: lenderId,
      fileExtensions: ['xlsx'],
      doNotDeleteTmpFile: true,
    };

    const document = await DocumentService.uploadFile(data);

    const validHeaders = await LenderMisBatchUpdateRowService.validateLenderMisHeaders({
      lenderId,
      filePath,
    });

    if (!validHeaders) {
      throw { message: `Invalid Columns in Excel for given lender` };
    }

    const batchUpdate = await BatchUpdate.create({
      type: documentType,
      documentId: document.id,
      adminId: ctx.auth.user.id,
      lenderId,
      totalCount: 0,
      successCount: 0,
      errorCount: 0,
    });

    const misBatchUploadEvent = 'upload:lender-mis-batch-upload';
    const options = {
      batchId: batchUpdate.id,
      documentId: document.id,
      adminId: ctx.auth.user.id,
    };

    Event.emit(misBatchUploadEvent, options);
    await batchUpdate.refresh();
    return batchUpdate;
  }
}

export default new LenderMisBatchUpdateService();
