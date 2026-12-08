import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pdfBureauSummary: schema.object.optional().anyMembers(),
    customerDetails: schema.object.optional().anyMembers(),
    regenerate: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
