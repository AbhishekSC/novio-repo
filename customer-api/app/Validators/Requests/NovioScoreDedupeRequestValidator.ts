import { schema } from '@ioc:Adonis/Core/Validator';
import { NovioScoreLanguageEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import Utils from 'App/Utils/Utils';

export default class NovioScoreDedupeRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    language: schema.enum(Object.values(NovioScoreLanguageEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'CustomerId is required',
    'language.required': 'language is required',
    'language.enum': 'Enter a valid language',
  };
}
