import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherUploadStatusEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherUploadLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    uploadedBy: schema.number(),
    fileName: schema.string({ trim: true }, [rules.maxLength(500)]),
    fileUrl: schema.string({ trim: true }, [rules.maxLength(1000)]),
    voucherMasterId: schema.string.optional({ trim: true }),
    totalRows: schema.number.optional(),
    successCount: schema.number.optional(),
    failureCount: schema.number.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    status: schema.enum(Object.values(SpendVoucherUploadStatusEnum)),
    processedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'uploadedBy.required': 'Uploaded by is required',
    'fileName.required': 'File name is required',
    'fileUrl.required': 'File URL is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
  };
}
