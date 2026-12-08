import { schema } from '@ioc:Adonis/Core/Validator';
import { NovioScoreLanguageEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import Utils from 'App/Utils/Utils';

export default class NovioScoreGeneratePropsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    language: schema.enum(Object.values(NovioScoreLanguageEnum)),
    bureauSummary: schema.object.optional().anyMembers(),
    generateAudio: schema.boolean.optional(),
    fetchedDate: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'language.required': 'language is required',
    'language.enum': 'Enter a valid language',
  };
}
