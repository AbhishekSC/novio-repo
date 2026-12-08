import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScoreLanguageEnum } from '../contracts/enum/core';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    customerDetails: schema.object.optional().anyMembers(),
    bureauSummary: schema.object.optional().anyMembers(),
    videoBureauSummary: schema.object.optional().anyMembers(),
    language: schema.enum(Object.values(NovioScoreLanguageEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
