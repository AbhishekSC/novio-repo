import Event from '@ioc:Adonis/Core/Event';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Admin from 'App/Models/Admin';
import Customer from 'App/Models/Customer';
import SbmUserRetentionBatchUpdateRow from 'App/Models/SbmUserRetentionBatchUpdateRow';
import SbmUserRetentionQueueLog from 'App/Models/SbmUserRetentionQueueLog';
import Utils from 'App/Utils/Utils';
import { BatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { SuccessType } from 'Contracts/types/Core';
import DocumentService from './DocumentService';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import { SpenseEventNamesEnum, SpenseWebhookNameEnum } from 'Contracts/enums/SbmSpense';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export type SbmUserRetentionJsonType = {
  'Customer Code': string;
  'SR No': string;
  Description: string;
};

class AdminSbmUserRetentionService {
  public async storeSbmUserRetention(ctx: HttpContextContract): Promise<SuccessType> {
    const adminId = ctx.auth?.user?.id;
    if (!adminId) {
      throw new UnProcessableException('User auth not found.');
    }

    const allowedMobiles = [8452986055, 9594116556, 8369882242];

    const admin = await Admin.find(adminId);
    if (!admin || !allowedMobiles.includes(admin.mobile)) {
      throw new UnProcessableException('You are not allowed to upload SBM user retention data.');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload file.');
    }

    if (file.extname !== 'csv') {
      throw new UnProcessableException('Please upload file in “csv” format.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `sbm-user-retention/${fileName}`;

    const data = {
      request: ctx.request,
      type: BatchUpdateTypeEnum.SBM_USER_RETENTION,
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

    Event.emit('upload:sbm-user-retention', {
      adminId,
      documentId: document.id,
    });

    return {
      success: true,
    };
  }

  public async showSbmUserRetentionLogs(
    pagination: { page: number; limit: number },
    adminId: number,
  ): Promise<SbmUserRetentionQueueLog[]> {
    return await SbmUserRetentionQueueLog.query()
      .where({ adminId })
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(pagination.page || 1, pagination.limit || 10);
  }

  public async downloadSbmUserRetentionCsvDocument(logId: number): Promise<{ csv: string; filePrefix: string }> {
    const sbmUserRetentionQueueLog = await SbmUserRetentionQueueLog.find(logId);
    if (!sbmUserRetentionQueueLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!sbmUserRetentionQueueLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const csv = await this.getCsvDocument(sbmUserRetentionQueueLog.id);
    const filePrefix = 'sbm-user-retention-batch-update';

    return {
      csv,
      filePrefix,
    };
  }

  public async getCsvDocument(logId: number): Promise<string> {
    const rows = await SbmUserRetentionBatchUpdateRow.query().where({ logId }).orderBy('createdAt');
    const data = this.processRows(rows);
    const fields = ['Customer Code', 'SR No', 'Description', 'Response'];
    return Utils.jsonToCsv<SbmUserRetentionJsonType & { Response: string }>(fields, data);
  }

  private processRows(
    batchUpdateRows: SbmUserRetentionBatchUpdateRow[],
  ): (SbmUserRetentionJsonType & { Response: string })[] {
    return batchUpdateRows.map((row) => ({
      'Customer Code': row.customerCode,
      Description: row.description,
      'SR No': row.srNumber,
      Response: row.response,
    }));
  }

  public async validateAndLoadCustomer(customerCode: string): Promise<Customer> {
    const customer = await Customer.findOneBy({ code: customerCode });
    if (!customer) {
      throw { message: 'Customer not found' };
    }

    await Promise.all([
      customer.load('mobile'),
      customer.load('customerSbmLeadDetails'),
      customer.load('customerSbmSummary'),
    ]);

    if (!customer.mobile?.mobile) {
      throw { message: 'Mobile not found' };
    }

    if (!customer.customerSbmLeadDetails) {
      throw { message: 'Customer SBM Lead Details not found' };
    }

    if (!customer.customerSbmLeadDetails?.cardIssued) {
      throw { message: 'Customer card is not issued' };
    }

    if (customer.customerSbmSummary?.cardClosed) {
      throw { message: 'Customer card is already closed' };
    }

    const creditCardClosureInitiatedTimeline = await CustomerSpenseTimeline.query()
      .where({ customerId: customer.id, eventName: SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST })
      .orderBy('createdAt', 'desc')
      .first();

    if (creditCardClosureInitiatedTimeline) {
      const creditCardClosureOtpValidateTimeline = await CustomerSpenseTimeline.query()
        .where({
          customerId: customer.id,
          eventName: SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
        })
        .andWhereRaw(`response-> 'event' -> 'data' ->> 'code' = 'BANK_CREDIT_CARD_CLOSURE_OTP_SUCCESS'`)
        .where('createdAt', '>', creditCardClosureInitiatedTimeline.createdAt.toJSDate())
        .first();

      if (!creditCardClosureOtpValidateTimeline) {
        throw {
          message: `Customer did not verify the OTP for the card closure initiated on ${creditCardClosureInitiatedTimeline.createdAt.toFormat(
            'yyyy-MMM-dd HH:mm:ss',
          )}`,
        };
      }

      const creditCardClosureRetainOrUnlockTimeline = await CustomerSpenseTimeline.query()
        .where({
          customerId: customer.id,
        })
        .andWhereIn('eventName', [
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UNLOCK,
        ])
        .where('createdAt', '>', creditCardClosureInitiatedTimeline.createdAt.toJSDate())
        .first();

      if (creditCardClosureRetainOrUnlockTimeline) {
        throw {
          message: `Customer has already retained via OTP on ${creditCardClosureRetainOrUnlockTimeline.createdAt.toFormat(
            'yyyy-MMM-dd HH:mm:ss',
          )}`,
        };
      }

      const lastSuccessfulUserRetentionLog = await SpenseRequestResponseLog.query()
        .where({
          customerId: customer.id,
          step: SpenseStepEnum.SPENSE_USER_RETENTION,
          status: ResponseStatusEnum.SUCCESS,
        })
        .where('createdAt', '>', creditCardClosureInitiatedTimeline.createdAt.toJSDate())
        .first();

      if (lastSuccessfulUserRetentionLog) {
        throw {
          message: `Customer has already retained via S2S API on ${lastSuccessfulUserRetentionLog.createdAt.toFormat(
            'yyyy-MMM-dd HH:mm:ss',
          )}`,
        };
      }
    }

    return customer;
  }
}

export default new AdminSbmUserRetentionService();
