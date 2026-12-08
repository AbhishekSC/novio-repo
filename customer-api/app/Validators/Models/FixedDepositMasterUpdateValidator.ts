import { schema } from '@ioc:Adonis/Core/Validator';
import { FixeraIssuerEnum } from 'App/Libraries/Fixera/contracts';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class FixedDepositMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    issuerId: schema.enum.optional(Object.values(FixeraIssuerEnum)),
    issuer: schema.string.optional(),
    isActive: schema.boolean.optional(),
    order: schema.number.optional(),
    keyHighlight: schema.string.optional(),
    tenure: schema.number.optional(),
    amount: schema.number.optional(),
    payout: schema.string.optional(),
    redirect: schema.string.optional(),
    interestRate: schema.number.optional(),
    gradient: schema.string.optional(),
    icon: schema.string.optional(),
    meta: schema.object.optional().members({
      senior: schema.boolean.optional(),
      tax: schema.boolean.optional(),
      women: schema.boolean.optional(),
      renewal: schema.boolean.optional(),
    }),
  });

  public messages = {};
}
