import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { SftpOperationEnum, SftpStatusEnum } from 'App/Libraries/sftp/contract/enums';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class SftpLogsCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    source: schema.enum([...Object.values(LenderEnum), 'GOOGLE_ADS']),
    operation: schema.enum(Object.values(SftpOperationEnum)),
    localFilePath: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
    remoteFilePath: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
    status: schema.enum.optional(Object.values(SftpStatusEnum)),
    errorMessage: schema.string.optional({ trim: true }),
    fileSize: schema.number.optional(),
    duration: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.required': 'Source is required',
    'source.enum': 'Source must be a valid type',
    'operation.required': 'Operation is required',
    'operation.enum': 'Operation must be a valid SFTP operation',
    'localFilePath.maxLength': 'Local file path cannot exceed 500 characters',
    'remoteFilePath.maxLength': 'Remote file path cannot exceed 500 characters',
    'status.enum': 'Status must be a valid SFTP status',
  };
}
