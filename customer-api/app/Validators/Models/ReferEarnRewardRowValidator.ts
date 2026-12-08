import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import Utils from 'App/Utils/Utils';

export default class ReferEarnRewardRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    referralTransactionId: schema.number(), // This is the transaction ID of the referral transaction which is used to link the reward to the referral transaction
    vpaId: schema.string.optional({ trim: true }),
    novioId: schema.string.optional({ trim: true }),
    mobileNumber: schema.number.optional([rules.phone()]),
    name: schema.string.optional({ trim: true }),
    type: schema.enum.optional(Object.values(ReferEarnRecipientEnum)),
    refereeNovioId: schema.string.optional({ trim: true }),
    cardIssuedDate: schema.string.optional({ trim: true }),
    lender: schema.string.optional({ trim: true }),
    fdAmount: schema.number.optional([rules.range(0, 100000000)]),
    campaignName: schema.string.optional({ trim: true }),
    paymentAmount: schema.number([rules.range(0, 100000000)]),
    paymentStatus: schema.string({ trim: true }),
    paymentDate: schema.string({ trim: true }),
    utr: schema.string.optional({ trim: true }),
    remarks: schema.string.optional({ trim: true }),
    comment: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'referralTransactionId.required': 'Referral transaction ID is required',
    'vpaId.required': 'VPA ID is required',
    'novioId.required': 'Novio ID is required',
    'mobileNumber.required': 'Mobile number is required',
    'mobileNumber.phone': 'Please provide a valid mobile number',
    'name.required': 'Name is required',
    'type.required': 'Type is required',
    'type.enum': 'Type must be REFERRER or REFEREE',
    'cardIssuedDate.required': 'Card issued date is required',
    'lender.required': 'Lender is required',
    'fdAmount.range': 'FD Amount must be between {{ options.start }} and {{ options.stop }}',
    'campaignName.required': 'Campaign name is required',
    'paymentAmount.required': 'Payment amount is required',
    'paymentAmount.range': 'Payment amount must be between {{ options.start }} and {{ options.stop }}',
    'paymentStatus.required': 'Payment status is required',
    'paymentDate.required': 'Payment date is required',
  };
}
