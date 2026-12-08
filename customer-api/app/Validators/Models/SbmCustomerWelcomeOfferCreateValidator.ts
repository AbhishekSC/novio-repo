import { rules, schema } from '@ioc:Adonis/Core/Validator';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import Utils from 'App/Utils/Utils';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';

export default class SbmCustomerWelcomeOfferCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([
      rules.unique({ table: SbmCustomerWelcomeOffer.table, column: SbmCustomerWelcomeOffer.columnName('customerId') }),
    ]),
    promoCode: schema.string({ trim: true }, [
      rules.unique({ table: SbmCustomerWelcomeOffer.table, column: SbmCustomerWelcomeOffer.columnName('promoCode') }),
    ]),
    offer: schema.enum(Object.values(WelcomeOfferOptionsEnum)),
    offerSelectedDate: schema.date.optional(),
    isAssigned: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.unique': 'Promo code is already mapped for this customer',
    'promoCode.required': 'Promo code is required',
    'promoCode.unique': 'This promo code is already mapped for another customer',
    'offer.required': 'Offer selection is required',
    'offer.enum': 'Select a valid offer',
  };
}
