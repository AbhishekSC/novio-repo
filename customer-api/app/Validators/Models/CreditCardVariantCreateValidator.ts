import { schema, rules } from '@ioc:Adonis/Core/Validator';

import CreditCardVariant from 'App/Models/CreditCardVariant';
import Lender from 'App/Models/Lender';
import Utils from 'App/Utils/Utils';

export default class CreditCardVariantCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.unique({ table: CreditCardVariant.table, column: 'id' }),
    ]),
    lenderId: schema.string({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.exists({ table: Lender.table, column: 'id' }),
    ]),
    name: schema.string({ trim: true }, [rules.maxLength(100)]),
    image: schema.string.nullableAndOptional({ trim: true }, [rules.url(), rules.maxLength(200)]),
    savings: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    isActive: schema.boolean(),
    cardCodes: schema.object.optional().members({
      visa: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
      rupay: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
      masterCard: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
      amex: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
      dinersClub: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'id.maxLength': 'Id cannot be longer than {{ options.maxLength }} characters',
    'cardCode.unique': 'Card code is already in use',
    'cardCode.maxLength': 'Card code cannot be longer than {{ options.maxLength }} characters',
    'lenderId.exists': 'Lender Id should be valid',
    'lenderId.maxLength': 'Lender Id cannot be longer than {{ options.maxLength }} characters',
    'name.required': 'Name is required',
    'name.maxLength': 'Name cannot be longer than {{ options.maxLength }} characters',
    'image.url': 'Enter a valid Image Url',
    'image.maxLength': 'Image Url can be max {{ options.maxLength }} characters long',
    'savings.maxLength': 'Savings cannot be longer than {{ options.maxLength }} characters',
    'isActive.required': 'Is Active is required',
  };
}
