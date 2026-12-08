import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Lender from 'App/Models/Lender';
import LenderProduct from 'App/Models/LenderProduct';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';

export default class LenderProductUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional({ trim: true }, [rules.unique({ table: LenderProduct.table, column: 'id' })]),
    name: schema.string.optional({ trim: true }, [rules.maxLength(150)]),
    lenderId: schema.enum.optional(Object.values(LenderEnum), [rules.exists({ table: Lender.table, column: 'id' })]),
    productId: schema.enum.optional(Object.values(ProductEnum)),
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
}
