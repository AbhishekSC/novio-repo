import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanTypeEnum } from 'Contracts/enums/NovioScore';

export default class NovioScorePlanCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string(),
    type: schema.enum(Object.values(NovioScorePlanTypeEnum)),
    rate: schema.number(),
    minScore: schema.number.optional(),
    maxScore: schema.number.optional(),
    isPopular: schema.boolean.optional(),
    isPreSelected: schema.boolean.optional(),
    isLimitedTimeOffer: schema.boolean.optional(),
    isActive: schema.boolean(),
    discountedRate: schema.number(),
    description: schema.string.optional({ trim: true }),
    name: schema.string({ trim: true }),
    validity: schema.number.optional(),
    eligibleForNtc: schema.boolean.optional(),
    eligibleForCardIssuedCustomer: schema.boolean.optional(),
    eligibleForUpi: schema.boolean.optional(),
    eligibleForNewCustomer: schema.boolean.optional(),
    freeMonths: schema.number.optional(),
    fdAmount: schema.number.optional(),
    includesVideoReport: schema.boolean.optional(),
    includesPdfReport: schema.boolean.optional(),
    ctaText: schema.string.optional({ trim: true }),
    planDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Plan id is required',
    'type.required': 'Novio score plan type is required',
    'type.enum': 'Invalid novio score plan type',
    'rate.required': 'Plan rate is required',
    'isActive.required': 'Plan active status is required',
    'discountedRate.required': 'Plan discounted rate is required',
    'name.required': 'Plan name is required',
  };
}
