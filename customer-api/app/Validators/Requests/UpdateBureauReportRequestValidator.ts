import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauProviderEnum } from 'Contracts/enums/Core';

export default class UpdateBureauReportRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(
    Object.assign({}, this.data, {
      isReportRequired: this.data?.type === BureauReportTypeEnum.BUREAU,
    }),
  );

  public schema = schema.create({
    mobile: schema.number(),
    type: schema.enum(Object.values(BureauReportTypeEnum)),
    fetchDate: schema.date(),
    report: schema.object.nullable([rules.requiredWhen('isReportRequired', '=', true)]).anyMembers(),
    bureauProvider: schema.enum(Object.values(BureauProviderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile is required',
    'type.required': 'Type is required',
    'type.enum': 'Invalid Type provided',
    'fetchDate.required': 'fetch date is required',
    'report.requiredWhen': 'report is required',
    'bureauProvider.required': 'Bureau provider is required',
    'bureauProvider.enum': 'Please provide a valid bureau provider value',
  };
}
