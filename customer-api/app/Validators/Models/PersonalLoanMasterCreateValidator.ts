import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PersonalLoanMaster from 'App/Models/PersonalLoanMaster';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class PersonalLoanMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional([rules.unique({ table: PersonalLoanMaster.table, column: 'id' })]),
    lenderId: schema.enum(Object.values(LenderEnum)),
    title: schema.string(),
    icon: schema.string(),
    description: schema.string(),
    details: schema.object().members({
      list: schema.array().members(
        schema.object.optional().members({
          key: schema.string(),
          value: schema.string(),
        }),
      ),
    }),
    loanAmount: schema.number(),
    keyHighlight: schema.string(),
    ctaText: schema.string(),
    ctaUrl: schema.string(),
    isActive: schema.boolean(),
    order: schema.number(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lenderId.required': 'lender ID is required',
    'lenderId.enum': 'please provide lender ID',
    'title.required': 'title is required',
    'icon.required': 'icon is required',
    'description.required': 'description is required',
    'details.required': 'details is required',
    'loanAmount.required': 'loanAmount is required',
    'keyHighlight.required': 'key highlight is required',
    'ctaText.required': 'cta text is required',
    'ctaUrl.required': 'cta url is required',
    'isActive.required': 'isActive is required',
    'order.required': 'order is required',
  };
}
