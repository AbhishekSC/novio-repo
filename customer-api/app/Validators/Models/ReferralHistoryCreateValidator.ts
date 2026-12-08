import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class ReferralHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    referrerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    refereeId: schema.number(),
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
