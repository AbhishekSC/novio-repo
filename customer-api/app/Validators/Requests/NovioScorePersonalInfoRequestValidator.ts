import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class NovioScorePersonalInfoRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fullName: schema.string({ trim: true }, [rules.maxLength(150), rules.minLength(3)]),
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    birthDate: schema.date({ format: 'yyyy-MM-dd' }, [rules.age()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'fullName.required': 'Full Name is required',
    'fullName.maxLength': 'Name can be max {{ options.maxLength }} characters long',
    'fullName.minLength': 'Name must be minimum {{ options.minLength }} characters long',
    'pan.required': 'PAN is required',
    'pan.pan': 'Enter a valid PAN',
    'birthDate.required': 'Date of Birth is required',
    'birthDate.date': 'Enter a valid date',
    'birthDate.age': 'You need to be at least 18 to apply',
  };
}
