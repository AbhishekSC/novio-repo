import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DcbFileTypeEnum, DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';

export default class FileLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fileName: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    fileType: schema.enum.optional(Object.values(DcbFileTypeEnum)),
    source: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    filePath: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
    sftpDownloadedAt: schema.date.optional(),
    totalRecords: schema.number.optional(),
    processedRecords: schema.number.optional(),
    failedRecords: schema.number.optional(),
    status: schema.enum.optional(Object.values(DcbFileStatusEnum)),
    reportingDate: schema.date.optional(),
    documentId: schema.number.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
