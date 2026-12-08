import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class RazorpayVerifySignatureRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    orderId: schema.string({ trim: true }),
    paymentId: schema.string({ trim: true }),
    signature: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'orderId.required': 'Order ID is required',
    'paymentId.required': 'Payment ID is required',
    'signature.required': 'Signature is required',
  };
}
