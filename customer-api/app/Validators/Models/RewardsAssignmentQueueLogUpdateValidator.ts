import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RewardsAssignmentStatusEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';

export default class RewardsAssignmentQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    voucherPartner: schema.enum.optional(Object.values(VoucherPartnerEnum)),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    remark: schema.string.optional(),
    errorDetails: schema.string.optional(),
    assignmentStatus: schema.enum.optional(Object.values(RewardsAssignmentStatusEnum)),

    retryCount: schema.number.optional(),
  });

  public messages = {
    'assignmentStatus.enum': 'Enter a valid rewards assignment status',
    'voucherPartner.enum': 'Enter a valid voucher partner',
  };

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
