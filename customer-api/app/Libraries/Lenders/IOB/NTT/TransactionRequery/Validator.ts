import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class TransactionRequeryValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    payInstrument: schema.object().members({
      headDetails: schema.object().members({
        api: schema.string(),
        source: schema.string(),
      }),
      merchDetails: schema.object().members({
        merchId: schema.number(),
        password: schema.string(),
        merchTxnId: schema.string(),
        merchTxnDate: schema.string(),
      }),
      payDetails: schema.object().members({
        atomTxnId: schema.string(),
        amount: schema.number(),
        txnCurrency: schema.string(),
        signature: schema.string.optional(),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'payInstrument.required': 'Pay instrument is required',
    'payInstrument.merchDetails.merchTxnId.required': 'Merchant transaction ID is required',
    'payInstrument.merchDetails.merchTxnDate.required': 'Merchant transaction date is required',
    'payInstrument.payDetails.atomTxnId.required': 'Atom transaction ID is required',
    'payInstrument.payDetails.amount.required': 'Amount is required',
  };
}
