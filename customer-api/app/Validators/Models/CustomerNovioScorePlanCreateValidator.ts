import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanTypeEnum, NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';

export default class CustomerNovioScorePlanCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    planType: schema.enum(Object.values(NovioScorePlanTypeEnum)),
    status: schema.enum(Object.values(NovioScorePlanStatusEnum)),
    startDate: schema.date.optional({}, [rules.requiredWhen('status', '=', NovioScorePlanStatusEnum.ACTIVE)]),
    endDate: schema.date.optional({}, [rules.requiredWhen('status', '=', NovioScorePlanStatusEnum.ACTIVE)]),
    transactionId: schema.number.optional(),
    remark: schema.string.optional(),
    amount: schema.number(),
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
    'customerId.required': 'Customer Id is required',
    'planType.enum': 'Please provide a valid plan type',
    'planType.required': 'Plan type is required',
    'status.required': 'Status is required',
    'status.enum': 'Please provide a valid status',
    'startDate.requiredWhen': 'Start date is required',
    'endDate.requiredWhen': 'End date is required',
    'amount.required': 'Amount is required',
  };
}
