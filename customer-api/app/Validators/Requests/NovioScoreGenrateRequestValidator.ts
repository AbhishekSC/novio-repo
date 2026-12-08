import { schema } from '@ioc:Adonis/Core/Validator';
import { NovioScoreLanguageEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import Utils from 'App/Utils/Utils';

export default class NovioScoreGenerateRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    language: schema.enum.optional(Object.values(NovioScoreLanguageEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'language.enum': 'Enter a valid language',
  };
}
