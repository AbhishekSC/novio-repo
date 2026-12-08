import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from '../../Utils/Utils';

export default class SbmHeadlessEventRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
