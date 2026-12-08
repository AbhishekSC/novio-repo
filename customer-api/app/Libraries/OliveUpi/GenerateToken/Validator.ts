import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.string({ trim: true }, [rules.phone()]),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    merchantId: schema.string({ trim: true }),
    merchantChannelId: schema.string({ trim: true }),
    subMerchantId: schema.string({ trim: true }),
    mccCode: schema.string.optional({ trim: true }),
    uniqueCustomerId: schema.string({ trim: true }),
    timestamp: schema.string({ trim: true }),
    uniqueTransactionId: schema.string({ trim: true }),
    merchantChecksum: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
