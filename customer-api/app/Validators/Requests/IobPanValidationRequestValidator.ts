import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobPanValidationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.alpha({ allow: ['space'] }), rules.maxLength(100)]),
    birthDate: schema.date({ format: 'yyyy-MM-dd' }, [rules.age()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'pan.pan': 'Please provide a valid PAN number',
    'fullName.required': 'Full name is required',
    'fullName.alpha': 'Full name must only contain letters and spaces',
    'fullName.maxLength': 'Full name should not exceed {{ options.maxLength }} characters',
    'birthDate.required': 'Birth date is required',
    'birthDate.age': 'You must be at least 18 years old',
  };
}
