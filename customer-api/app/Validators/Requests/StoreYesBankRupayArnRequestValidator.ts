import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class StoreYesBankRupayArnRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    credilioLeadId: schema.number(),
    arn: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
