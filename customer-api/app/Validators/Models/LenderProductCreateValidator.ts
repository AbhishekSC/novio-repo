import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Lender from 'App/Models/Lender';
import LenderProduct from 'App/Models/LenderProduct';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';

export default class LenderProductCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [
      rules.maxLength(110),
      rules.unique({ table: LenderProduct.table, column: 'id' }),
    ]),
    name: schema.string({ trim: true }, [rules.maxLength(150)]),
    lenderId: schema.enum(Object.values(LenderEnum), [rules.exists({ table: Lender.table, column: 'id' })]),
    productId: schema.enum(Object.values(ProductEnum)),
    subProductId: schema.enum.optional(Object.values(CreditCardSubProductEnum)),
    isActive: schema.boolean.optional(),
    issuedReapplyDays: schema.number.optional(),
    rejectedReapplyDays: schema.number.optional(),
    logo: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(255)]),
    icon: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(255)]),
    order: schema.number.optional(),
    isAppActive: schema.boolean.optional(),
    isWebActive: schema.boolean.optional(),
    shortName: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Id is required',
    'id.unique': 'Id must be unique',
    'name.required': 'Name is required',
    'lenderId.required': 'Lender is required',
    'lenderId.exists': 'Lender does not exist',
    'productId.required': 'Product is required',
  };
}
