import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Lender from 'App/Models/Lender';
import LenderProduct from 'App/Models/LenderProduct';
import NovioCardMaster from 'App/Models/NovioCardMaster';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';
import { NovioCardBenefitKeyEnum } from 'Contracts/enums/NovioCards';
import { AnalyticsToolsEnum } from 'Contracts/enums/ScreenView';

export default class NovioCardMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional({ trim: true }, [
      rules.maxLength(110),
      rules.unique({ table: NovioCardMaster.table, column: 'id' }),
    ]),
    lenderId: schema.enum(Object.values(LenderEnum), [rules.exists({ table: Lender.table, column: 'id' })]),
    lenderProductId: schema.string({ trim: true }, [rules.exists({ table: LenderProduct.table, column: 'id' })]),
    name: schema.string({ trim: true }),
    shortName: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    title: schema.string({ trim: true }),
    subTitle: schema.string({ trim: true }),
    cardImage: schema.string({ trim: true }),
    fdAmount: schema.number.nullableAndOptional(),
    isSecured: schema.boolean.optional(),
    benefits: schema.object().members({
      data: schema.array().members(
        schema.object().members({
          key: schema.enum(Object.values(NovioCardBenefitKeyEnum)),
          title: schema.string({ trim: true }, [rules.maxLength(255)]),
          subTitle: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(255)]),
          icon: schema.string({ trim: true }, [rules.maxLength(255)]),
          bottomSheetContent: schema.object.optional().anyMembers(),
          event: schema.object().members({
            eventName: schema.string({ trim: true }),
            analyticsTools: schema.array().members(schema.enum(Object.values(AnalyticsToolsEnum))),
            eventProperties: schema.object().members({
              cardName: schema.string.optional(),
              buttonName: schema.string.optional(),
            }),
          }),
        }),
      ),
    }),
    order: schema.number.optional(),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id must be unique',
    'lenderId.required': 'Lender is required',
    'lenderId.exists': 'Lender does not exist',
    'lenderProductId.required': 'Lender product is required',
    'lenderProductId.exists': 'Lender product does not exist',
    'name.required': 'Name is required',
    'title.required': 'Title is required',
    'subTitle.required': 'Sub title is required',
    'cardImage.required': 'Card image is required',
    'benefits.required': 'Benefits are required',
  };
}
