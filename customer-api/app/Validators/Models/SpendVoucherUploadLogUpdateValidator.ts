import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherUploadStatusEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherUploadLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    uploadedBy: schema.number.optional(),
    fileName: schema.string.optional({ trim: true }),
    fileUrl: schema.string.optional({ trim: true }),
    voucherMasterId: schema.string.optional({ trim: true }),
    totalRows: schema.number.optional(),
    successCount: schema.number.optional(),
    failureCount: schema.number.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    status: schema.enum.optional(Object.values(SpendVoucherUploadStatusEnum)),
    processedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Enter a valid status',
  };
}
