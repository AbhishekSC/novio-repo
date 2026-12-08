import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanTypeEnum } from 'Contracts/enums/NovioScore';

export default class NovioScorePlanUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional(),
    type: schema.enum.optional(Object.values(NovioScorePlanTypeEnum)),
    rate: schema.number.optional(),
    minScore: schema.number.optional(),
    maxScore: schema.number.optional(),
    isPopular: schema.boolean.optional(),
    isPreSelected: schema.boolean.optional(),
    isLimitedTimeOffer: schema.boolean.optional(),
    isActive: schema.boolean.optional(),
    discountedRate: schema.number.optional(),
    description: schema.string.optional({ trim: true }),
    name: schema.string.optional({ trim: true }),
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
    'type.enum': 'Invalid novio score plan type',
  };
}
