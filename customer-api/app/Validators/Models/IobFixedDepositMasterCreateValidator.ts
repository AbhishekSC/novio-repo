import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class IobFixedDepositMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string(),
    label: schema.string(),
    tag: schema.object.optional().members({
      text: schema.string(),
      color: schema.string(),
    }),
    amount: schema.number(),
    fdRange: schema.string(),
    savingsText: schema.string(),
    benefits: schema.object().members({
      points: schema.array().members(
        schema.object().members({
          benefitId: schema.string(),
          label: schema.string(),
          included: schema.boolean(),
        }),
      ),
    }),
    isDefaultSelected: schema.boolean(),
    order: schema.number(),
    isActive: schema.boolean(),
    screen: schema.enum([CustomerScreenEnum.IOB_FD_SCREEN, CustomerScreenEnum.IOB_FD_SCREEN_V2]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.required': 'Screen is required',
    'screen.enum': 'Please provide a valid screen',
  };
}
