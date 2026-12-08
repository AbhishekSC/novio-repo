import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BureauApiVersionEnum } from 'Contracts/enums/Bureau';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    mobile: schema.number([rules.phone()]),
    firstName: schema.string({ trim: true }),
    lastName: schema.string({ trim: true }),
    birthDate: schema.string.optional({ trim: true }, [
      rules.regex(/^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])-\d{4}$/),
    ]),
    interval: schema.number.optional(),
    apiVersion: schema.enum.optional(Object.values(BureauApiVersionEnum)),
    consent: schema.boolean(),
    consentData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'birthDate.regex': 'Birth date must be in dd-MM-yyyy format',
    'apiVersion.enum': 'Provide a valid API version',
  };
}
