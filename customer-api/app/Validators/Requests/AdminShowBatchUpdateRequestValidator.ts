import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';

export default class AdminShowBatchUpdateRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(LenderMisBatchUpdateTypeEnum)),
    page: schema.number.optional(),
    limit: schema.number.optional(),
    from: schema.date.optional({ format: 'yyyy-MM-dd' }),
    to: schema.date.optional({ format: 'yyyy-MM-dd' }),
    adminId: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.enum': 'Enter valid Batch upload file type',
  };
}
