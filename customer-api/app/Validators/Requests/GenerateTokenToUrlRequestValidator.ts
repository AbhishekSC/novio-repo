import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';

export default class GenerateTokenToUrlRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    target: schema.enum(Object.values(OfferBannerTargetEnum)),
    targetUrl: schema.string({ trim: true }, [rules.url()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
