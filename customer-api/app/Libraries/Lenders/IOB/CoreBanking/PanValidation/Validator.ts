import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }, [rules.pan()]),
    name: schema.string({ trim: true }, [rules.maxLength(100)]),
    fatherName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    dateOfBirth: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'pan.pan': 'Invalid PAN format',
    'name.required': 'Name is required',
    'dateOfBirth.required': 'Date of birth is required',
  };
}
