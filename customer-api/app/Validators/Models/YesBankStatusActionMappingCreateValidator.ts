import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { YesCustomerStatusEnum, YesBankCreditCardSubStatusEnum } from 'Contracts/enums/YesBankEnum';
import Utils from 'App/Utils/Utils';

export default class YesBankStatusActionMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum(Object.values(YesCustomerStatusEnum)),
    subStatus: schema.enum.optional(Object.values(YesBankCreditCardSubStatusEnum)),
    step: schema.number(),
    header: schema.object.optional().members({
      text: schema.string.optional({ trim: true }),
      color: schema.string.optional({ trim: true }),
    }),
    subHeader: schema.object.optional().members({
      text: schema.string.optional({ trim: true }),
      color: schema.string.optional({ trim: true }),
    }),
    bullets: schema.object.optional().members({
      list: schema.array.optional().members(schema.string({ trim: true })),
    }),
    primaryActionText: schema.string({ trim: true }, [rules.maxLength(30)]),
    infoText: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.required': 'Status is required',
    'status.enum': 'Invalid status value',
    'subStatus.enum': 'Invalid sub status value',
    'step.required': 'Step is required',
    'step.number': 'Step must be a number',
    'primaryActionText.required': 'Primary action text is required',
    'primaryActionText.maxLength': 'Primary action text can be max {{ options.maxLength }} characters long',
  };
}
