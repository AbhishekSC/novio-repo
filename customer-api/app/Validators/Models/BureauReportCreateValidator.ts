import { rules, schema } from '@ioc:Adonis/Core/Validator';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauSourceEnum } from 'Contracts/enums/Core';

export default class BureauReportCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.unique({ table: BureauReport.table, column: BureauReport.columnName('customerId') }),
      rules.exists({ table: Customer.table, column: Customer.columnName('id') }),
    ]),
    report: schema.object.nullableAndOptional().anyMembers(),
    fetchDate: schema.date(),
    refreshDate: schema.date(),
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
    'customerId.required': 'Customer Id is required',
    'customerId.unique': 'Customer Id has to be unique',
    'fetchDate.required': 'Please enter Bureau Fetch Date',
    'refreshDate.required': 'Please enter Bureau Refresh Date',
    'createdFrom.enum': 'Enter a valid Bureau source',
    'type.enum': 'Please enter a valid Type',
  };
}
