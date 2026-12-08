import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Lender from 'App/Models/Lender';
import Utils from 'App/Utils/Utils';

export default class CreditCardVariantUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.string.optional({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.exists({ table: Lender.table, column: 'id' }),
    ]),
    name: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    image: schema.string.nullableAndOptional({ trim: true }, [rules.url(), rules.maxLength(200)]),
    savings: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    isActive: schema.boolean.optional(),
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
    'lenderId.exists': 'Lender Id should be valid',
    'lenderId.maxLength': 'Lender Id cannot be longer than {{ options.maxLength }} characters',
    'name.maxLength': 'Name cannot be longer than {{ options.maxLength }} characters',
    'image.url': 'Enter a valid Image Url',
    'image.maxLength': 'Image Url can be max {{ options.maxLength }} characters long',
    'savings.maxLength': 'Savings cannot be longer than {{ options.maxLength }} characters',
  };
}
