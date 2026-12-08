import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauSourceEnum } from 'Contracts/enums/Core';

export default class BureauReportUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    report: schema.object.nullableAndOptional().anyMembers(),
    fetchDate: schema.date.optional(),
    refreshDate: schema.date.optional(),
    createdFrom: schema.enum.optional(Object.values(BureauSourceEnum)),
    type: schema.enum.optional(Object.values(BureauReportTypeEnum)),
    isCrif: schema.boolean.optional(),
    meta: schema.object.optional().members({
      crifReportId: schema.string.optional({ trim: true }),
      crifRedirectUrl: schema.string.optional({ trim: true }),
    }),
    consent: schema.boolean.optional(),
    consentDate: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'createdFrom.enum': 'Enter a valid Bureau source',
    'type.enum': 'Please enter a valid Type',
  };
}
