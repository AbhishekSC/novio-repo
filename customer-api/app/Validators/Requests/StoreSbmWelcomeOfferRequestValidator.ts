import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';

export default class StoreSbmWelcomeOfferRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    selectedOffer: schema.enum(Object.values(WelcomeOfferOptionsEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'selectedOffer.required': 'Please select the offer',
    'selectedOffer.enum': 'Please select a valid offer',
  };
}
