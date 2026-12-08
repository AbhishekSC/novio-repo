import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class PersonalLoanMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    title: schema.string.optional(),
    icon: schema.string.optional(),
    description: schema.string.optional(),
    details: schema.object.optional().members({
      list: schema.array.optional().members(
        schema.object.optional().members({
          key: schema.string.optional(),
          value: schema.string.optional(),
        }),
      ),
    }),
    loanAmount: schema.number.optional(),
    keyHighlight: schema.string.optional(),
    ctaText: schema.string.optional(),
    ctaUrl: schema.string.optional(),
    isActive: schema.boolean.optional(),
    order: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
