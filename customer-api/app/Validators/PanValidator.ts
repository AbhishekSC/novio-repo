import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class PanValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'Pan is required',
  };
}
