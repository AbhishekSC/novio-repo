import { schema } from '@ioc:Adonis/Core/Validator';
import { FixeraIssuerEnum } from 'App/Libraries/Fixera/contracts';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class FixedDepositMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum(Object.values(LenderEnum)),
    issuerId: schema.enum(Object.values(FixeraIssuerEnum)),
    issuer: schema.string(),
    isActive: schema.boolean(),
    order: schema.number(),
    keyHighlight: schema.string(),
    tenure: schema.number(),
    amount: schema.number(),
    payout: schema.string(),
    redirect: schema.string(),
    interestRate: schema.number(),
    gradient: schema.string(),
    icon: schema.string(),
    meta: schema.object().members({
      senior: schema.boolean(),
      tax: schema.boolean(),
      women: schema.boolean(),
      renewal: schema.boolean(),
    }),
  });

  public messages = {
    'lenderId.required': 'The lender ID is required.',
    'issuerId.required': 'The issuer ID is required.',
    'issuer.required': 'The issuer name is required.',
    'isActive.required': 'Active status required',
    'order.required': 'The order field is required.',
    'keyHighlight.required': 'The key highlight is required.',
    'tenure.required': 'The tenure is required.',
    'amount.required': 'The amount is required.',
    'payout.required': 'The payout type is required.',
    'redirect.required': 'The redirect field is required.',
    'interestRate.required': 'The interest rate is required.',
    'meta.senior.required': 'The senior field is required in meta.',
    'meta.tax.required': 'The tax field is required in meta.',
    'meta.women.required': 'The women field is required in meta.',
    'meta.renewal.required': 'The renewal field is required in meta.',
  };
}
