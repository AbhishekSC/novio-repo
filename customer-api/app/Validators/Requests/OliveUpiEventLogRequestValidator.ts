import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class OliveUpiEventLogRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
