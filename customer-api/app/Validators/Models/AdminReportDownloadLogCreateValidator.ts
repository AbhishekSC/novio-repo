import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AdminReportEnum } from 'Contracts/enums/AdminReport';
import { ResponseTypeEnum } from 'Contracts/enums/ReportType';

export default class AdminLeadCreationDownloadLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    // adminId: schema.number([rules.exists({ table: AdminProfile.table, column: 'id' })]),
    from: schema.date.optional(),
    to: schema.date.optional(),
    fileUrl: schema.string.optional({ trim: true }, [rules.url()]),
    status: schema.enum.optional(Object.values(ResponseTypeEnum)),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    type: schema.enum.optional(Object.values(AdminReportEnum)),
    params: schema.object().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    // 'adminId.required': 'Admin id is required',
    // 'adminId.exists': 'Enter a valid Batch Id',
    'from.required': 'From Date is required',
    'from.exists': 'Please enter a valid date',
    'to.required': 'To Date is required',
    'to.exists': 'Please enter a valid date',
    'reportType.exists': 'Please enter a valid Report Type',
    'status.enum': 'Please enter a valid status Type',
    'type.enum': 'Please enter a valid Admin Report Type',
  };
}
