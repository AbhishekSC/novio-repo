import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';
import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import ExternalPartnerApiQueueLog from 'App/Models/ExternalPartnerApiQueueLog';
import Utils from 'App/Utils/Utils';

export default class ExternalPartnerApiQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ExternalPartnerApiQueueLog.table, column: 'id' })]),
    step: schema.enum(Object.values(Object.assign({}, ThriweStepEnum, MtuzoStepEnum))),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional(),
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    requestResponseLogId: schema.number(),
    partnerName: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    step: 'Please provide valid step name',
    params: 'Please provide valid params',
    requestResponseLogId: 'Please provide valid requestResponseId',
    partnerName: 'Please provide valid partnerName',
  };
}
