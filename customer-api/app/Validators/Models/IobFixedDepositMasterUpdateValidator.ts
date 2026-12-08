import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class IobFixedDepositMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional(),
    label: schema.string.optional(),
    tag: schema.object.optional().members({
      text: schema.string(),
      color: schema.string(),
    }),
    amount: schema.number.optional(),
    fdRange: schema.string.optional(),
    savingsText: schema.string.optional(),
    benefits: schema.object.optional().members({
      points: schema.array().members(
        schema.object().members({
          benefitId: schema.string(),
          label: schema.string(),
          included: schema.boolean(),
        }),
      ),
    }),
    isDefaultSelected: schema.boolean.optional(),
    order: schema.number.optional(),
    isActive: schema.boolean.optional(),
    screen: schema.enum.optional([CustomerScreenEnum.IOB_FD_SCREEN, CustomerScreenEnum.IOB_FD_SCREEN_V2]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.enum': 'Please provide a valid screen',
  };
}
