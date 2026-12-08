import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanTypeEnum, NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';

export default class CustomerNovioScorePlanUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    planType: schema.enum.optional(Object.values(NovioScorePlanTypeEnum)),
    status: schema.enum.optional(Object.values(NovioScorePlanStatusEnum)),
    startDate: schema.date.optional({}, [rules.requiredWhen('status', '=', NovioScorePlanStatusEnum.ACTIVE)]),
    endDate: schema.date.optional({}, [rules.requiredWhen('status', '=', NovioScorePlanStatusEnum.ACTIVE)]),
    remark: schema.string.optional(),
    amount: schema.number.optional(),
    transactionId: schema.number.optional(),
    invoiceNumber: schema.number.optional(),
    documentId: schema.number.optional(),
    meta: schema.object.optional().members({
      planDetails: schema.object.optional().anyMembers(),
      hasUsedFreeMonths: schema.boolean.optional(),
      freeSubscriptionsUsed: schema.number.optional(),
      freeWindowStartDate: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'planType.enum': 'Please provide a valid plan type',
    'status.enum': 'Please provide a valid status',
    'startDate.requiredWhen': 'Start date is required',
    'endDate.requiredWhen': 'End date is required',
  };
}
