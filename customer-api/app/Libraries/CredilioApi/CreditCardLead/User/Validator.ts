import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    isFiltered: schema.boolean(),
    code: schema.string.optional({ trim: true }),
    utmApplyFor: schema.string.optional({ trim: true }),
    utmOrgCode: schema.string.optional({ trim: true }),
    isSourceNovio: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
