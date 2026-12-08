import { rules, schema } from '@ioc:Adonis/Core/Validator';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import Utils from 'App/Utils/Utils';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';

export default class SbmCustomerWelcomeOfferBatchUpdateRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    promoCode: schema.string({ trim: true }, [
      rules.unique({ table: SbmCustomerWelcomeOffer.table, column: SbmCustomerWelcomeOffer.columnName('promoCode') }),
      rules.alphaNum(),
      rules.maxLength(30),
    ]),
    offer: schema.enum(Object.values(WelcomeOfferOptionsEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'promoCode.required': 'promo code is required',
    'promoCode.unique': 'Promo code already exists',
    'promoCode.alphaNum': 'Promo code should be alphanumeric only',
    'promoCode.maxLength': 'Promo code can have a maximum of {{ options.maxLength }} characters',
    'offer.required': 'Offer is required',
    'Offer.enum': `Select a valid offer ${Object.values(WelcomeOfferOptionsEnum).join('/')}`,
  };
}
