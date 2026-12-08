import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class ReferralHistoryUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    isRegistered: schema.boolean.optional(),
    isJourneyStarted: schema.boolean.optional(),
    referrerCode: schema.string.optional(),
    lenderId: schema.enum.optional([
      LenderEnum.SBM,
      LenderEnum.DCB_NOVIO,
      LenderEnum.YES_NOVIO,
      LenderEnum.DCB_NOVIO,
      LenderEnum.YES,
    ]),
    isCardIssued: schema.boolean.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
