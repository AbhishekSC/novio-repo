import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    merchantId: schema.string(),
    privateKey: schema.string(),
    mode: schema.string(),
    checksum: schema.string(),
    transactions: schema.array().members(
      schema.object().members({
        amount: schema.string(),
        processor_id: schema.string(),
      }),
    ),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
