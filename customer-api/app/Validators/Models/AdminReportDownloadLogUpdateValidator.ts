import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { ResponseTypeEnum } from 'Contracts/enums/ReportType';

export default class AdminLeadCreationDownloadLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fileUrl: schema.string.optional({ trim: true }, [rules.url()]),
    status: schema.enum.optional(Object.values(ResponseTypeEnum)),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Please enter a valid status Type',
  };
}
