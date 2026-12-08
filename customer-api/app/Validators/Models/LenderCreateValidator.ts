import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Lender from 'App/Models/Lender';
import Utils from 'App/Utils/Utils';

export default class LenderCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.unique({ table: Lender.table, column: 'id' }),
    ]),
    name: schema.string({ trim: true }, [rules.maxLength(100), rules.nameWithSpecialChar()]),
    shortName: schema.string({ trim: true }, [rules.maxLength(50), rules.nameWithSpecialChar()]),
    isActive: schema.boolean.optional(),
    icon: schema.string.nullableAndOptional({ trim: true }, [rules.url(), rules.maxLength(200)]),
    logo: schema.string({ trim: true }, [rules.url(), rules.maxLength(200)]),
    backgroundImage: schema.string.nullableAndOptional({ trim: true }, [rules.url(), rules.maxLength(200)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'id.maxLength': 'Id cannot be longer than {{ options.maxLength }} characters',
    'name.required': 'Name is required',
    'name.maxLength': 'Name cannot be longer than {{ options.maxLength }} characters',
    'shortName.required': 'Short Name is required',
    'shortName.maxLength': 'Short Name cannot be longer than {{ options.maxLength }} characters',
    'icon.url': 'Enter a valid Icon Url',
    'icon.maxLength': 'Icon Url can be max {{ options.maxLength }} characters long',
    'logo.url': 'Enter a valid Logo Url',
    'logo.maxLength': 'Logo Url can be max {{ options.maxLength }} characters long',
    'backgroundImage.url': 'Enter a valid Background Image',
    'backgroundImage.maxLength': 'Background Image can be max {{ options.maxLength }} characters long',
  };
}
