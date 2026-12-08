import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { YesCustomerStatusEnum, YesBankCreditCardSubStatusEnum } from 'Contracts/enums/YesBankEnum';
import Utils from 'App/Utils/Utils';

export default class YesBankStatusActionMappingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum.optional(Object.values(YesCustomerStatusEnum)),
    subStatus: schema.enum.optional(Object.values(YesBankCreditCardSubStatusEnum)),
    step: schema.number.optional(),
    header: schema.object.optional().members({
      text: schema.string({ trim: true }),
      color: schema.string({ trim: true }),
    }),
    subHeader: schema.object.optional().members({
      text: schema.string({ trim: true }),
      color: schema.string({ trim: true }),
    }),
    bullets: schema.object.optional().members({
      list: schema.array().members(schema.string({ trim: true })),
    }),
    primaryActionText: schema.string.optional({ trim: true }, [rules.maxLength(30)]),
    infoText: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Invalid status value',
    'subStatus.enum': 'Invalid sub status value',
    'step.number': 'Step must be a number',
    'header.text.required': 'Header text is required',
    'header.color.required': 'Header color is required',
    'subHeader.text.required': 'Sub header text is required',
    'subHeader.color.required': 'Sub header color is required',
    'bullets.list.required': 'Bullets list is required',
    'primaryActionText.maxLength': 'Primary action text can be max {{ options.maxLength }} characters long',
  };
}
