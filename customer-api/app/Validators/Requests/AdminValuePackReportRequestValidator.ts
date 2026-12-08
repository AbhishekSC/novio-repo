import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminValuePackReportRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.date.optional({ format: 'yyyy-MM-dd' }),
    to: schema.date.optional({ format: 'yyyy-MM-dd' }),
    customerCode: schema.string.optional([rules.alphaNum(), rules.maxLength(20)]),
    customerMobileNumber: schema.number.optional([rules.phone()]),
    airpayId: schema.number.optional(),
    isComplimentaryValuePack: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
