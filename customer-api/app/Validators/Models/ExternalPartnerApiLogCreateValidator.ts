import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import ExternalPartnerApiLog from 'App/Models/ExternalPartnerApiLog';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';

export default class ExternalPartnerApiErrorLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ExternalPartnerApiLog.table, column: 'id' })]),
    partnerName: schema.enum(Object.values(ExternalPartnerNameEnum)),
    apiName: schema.string(),
    benefitGroupId: schema.string.optional(),
    brandCode: schema.string.optional(),
    offerCode: schema.string.optional(),
    outletCode: schema.string.optional(),
    customerCode: schema.string.optional(),
    error: schema.object.optional().anyMembers(),
    currentResponse: schema.object.optional().anyMembers(),
    previousResponse: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    partnerName: 'Please provide valid entity',
    apiName: 'Please provide valid api',
  };
}
