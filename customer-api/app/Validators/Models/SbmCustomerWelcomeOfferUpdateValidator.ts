import { rules, schema } from '@ioc:Adonis/Core/Validator';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import Utils from 'App/Utils/Utils';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';

export default class SbmCustomerWelcomeOfferUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    customerId: schema.number.optional([
      rules.unique({
        table: SbmCustomerWelcomeOffer.table,
        column: SbmCustomerWelcomeOffer.columnName('customerId'),
        whereNot: { id: this.refs.id },
      }),
    ]),
    promoCode: schema.string.optional({ trim: true }, [
      rules.unique({
        table: SbmCustomerWelcomeOffer.table,
        column: SbmCustomerWelcomeOffer.columnName('promoCode'),
        whereNot: { id: this.refs.id },
      }),
    ]),
    offer: schema.enum.optional(Object.values(WelcomeOfferOptionsEnum)),
    offerSelectedDate: schema.date.optional(),
    isAssigned: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.unique': 'Promo code is already mapped for this customer',
    'promoCode.unique': 'This promo code is already mapped for another customer',
    'offer.enum': 'Select a valid offer',
  };
}
