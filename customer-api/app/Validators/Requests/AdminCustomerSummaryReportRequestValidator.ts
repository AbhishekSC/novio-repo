import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerDcbSummaryReportTypeEnum, CustomerSbmSummaryReportTypeEnum } from 'Contracts/enums/AdminReport';

export default class AdminCustomerSummaryRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.date({ format: 'yyyy-MM-dd' }),
    to: schema.date({ format: 'yyyy-MM-dd' }),
    customerCode: schema.string.optional([rules.alphaNum(), rules.maxLength(20)]),
    customerMobileNumber: schema.number.optional([rules.phone()]),
    customerSbmSummaryReportType: schema.enum.optional(Object.values(CustomerSbmSummaryReportTypeEnum)),
    customerDcbSummaryReportType: schema.enum.optional(Object.values(CustomerDcbSummaryReportTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'from.required': 'From Date is required',
    'to.required': 'To Date is required',
    'customerSbmSummaryReportType.enum': 'Enter a valid Report type',
    'customerDcbSummaryReportType.enum': 'Enter a valid report type',
  };
}
