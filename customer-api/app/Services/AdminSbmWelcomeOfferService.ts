import Event from '@ioc:Adonis/Core/Event';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Admin from 'App/Models/Admin';
import SbmCustomerWelcomeOfferQueueLog from 'App/Models/SbmCustomerWelcomeOfferQueueLog';
import Utils from 'App/Utils/Utils';
import { BatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { SuccessType } from 'Contracts/types/Core';
import DocumentService from './DocumentService';
import SbmCustomerWelcomeOfferBatchUpdateRowService from './SbmCustomerWelcomeOfferBatchUpdateRowService';

class AdminSbmWelcomeOfferService {
  public async storeSbmWelcomeOffer(ctx: HttpContextContract): Promise<SuccessType> {
    const adminId = ctx.auth?.user?.id;
    if (!adminId) {
      throw new UnProcessableException('User auth not found.');
    }

    const admin = await Admin.find(adminId);
    if (!admin || admin.roleId !== AdminRolesEnum.PRODUCT) {
      throw new UnProcessableException('You are not allowed to upload welcome offers.');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload file.');
    }
    if (file.extname !== 'csv') {
      throw new UnProcessableException('Please upload file in “csv” format.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `sbm-welcome-offer/${fileName}`;

    const data = {
      request: ctx.request,
      type: BatchUpdateTypeEnum.WELCOME_OFFER,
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

    Event.emit('upload:sbm-welcome-offer', {
      adminId,
      documentId: document.id,
    });

    return {
      success: true,
    };
  }

  public async showSbmWelcomeOfferLogs(
    { limit, page }: { limit?: number; page?: number },
    adminId: number,
  ): Promise<SbmCustomerWelcomeOfferQueueLog[]> {
    return SbmCustomerWelcomeOfferQueueLog.query()
      .where({ adminId })
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(page || 1, limit);
  }

  public async downloadSbmWelcomeOfferCsvDocument(logId: number): Promise<{ csv: string; filePrefix: string }> {
    const sbmWelcomeOfferQueueLog = await SbmCustomerWelcomeOfferQueueLog.find(logId);
    if (!sbmWelcomeOfferQueueLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!sbmWelcomeOfferQueueLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const csv = await SbmCustomerWelcomeOfferBatchUpdateRowService.getCsvDocument(sbmWelcomeOfferQueueLog.id);
    const filePrefix = 'sbm-welcome-offer-batch-update';

    return {
      csv,
      filePrefix,
    };
  }
}

export default new AdminSbmWelcomeOfferService();
