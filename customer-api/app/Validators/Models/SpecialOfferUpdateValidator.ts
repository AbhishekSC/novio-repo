import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { SpecialOfferBenefitEnum, SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';

export default class SpecialOfferUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(SpecialOfferTypeEnum)),
    benefit: schema.enum.optional(Object.values(SpecialOfferBenefitEnum)),
    offerStatus: schema.string.optional({ trim: true }),
    isActive: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
    limit: schema.number.optional(),
    count: schema.number.optional(),
    offerData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
