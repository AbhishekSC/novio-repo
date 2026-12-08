import { schema, rules } from '@ioc:Adonis/Core/Validator';

import SpecialOffer from 'App/Models/SpecialOffer';
import Utils from 'App/Utils/Utils';
import { SpecialOfferBenefitEnum, SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';

export default class SpecialOfferCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [rules.maxLength(50), rules.unique({ table: SpecialOffer.table, column: 'id' })]),
    type: schema.enum(Object.values(SpecialOfferTypeEnum)),
    benefit: schema.enum(Object.values(SpecialOfferBenefitEnum)),
    offerStatus: schema.string.optional({ trim: true }),
    isActive: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    startDate: schema.date(),
    endDate: schema.date(),
    limit: schema.number(),
    count: schema.number.optional(),
    offerData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'id is required',
    'id.maxLength': 'Id cannot be longer than {{ options.maxLength }} characters',
    'image.required': 'Image is required',
    'screen.required': 'Screen is required',
    'startDate.required': 'Start Date is required',
    'endDate.required': 'End Date is required',
    'type.required': 'Type is required',
    'type.enum': 'Please provide a valid type',
    'screen.enum': 'Please provide a valid current screen',
    'target.enum': 'Please provide a valid target screen',
    'limit.required': 'Enter a valid Limit',
  };
}
