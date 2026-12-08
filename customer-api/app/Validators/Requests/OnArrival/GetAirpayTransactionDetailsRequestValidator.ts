import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetAirpayTransactionDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    airpayTransactionId: schema.number.optional([rules.requiredIfNotExists('transactionId')]),
    transactionId: schema.number.optional([rules.requiredIfNotExists('airpayTransactionId')]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'airpayTransactionId.requiredIfNotExists': 'Transaction id is required',
    'transactionId.requiredIfNotExists': 'Transaction id is required',
  };
}
