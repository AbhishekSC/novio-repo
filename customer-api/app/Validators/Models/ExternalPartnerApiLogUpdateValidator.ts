import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import ExternalPartnerApiLog from 'App/Models/ExternalPartnerApiLog';

export default class ExternalPartnerApiErrorLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ExternalPartnerApiLog.table, column: 'id' })]),
    partnerName: schema.string.optional(),
    apiName: schema.string.optional(),
    benefitGroupId: schema.string.optional(),
    brandCode: schema.string.optional(),
    offerCode: schema.string.optional(),
    outletCode: schema.string.optional(),
    customerCode: schema.string.optional(),
    error: schema.string.optional(),
    currentResponse: schema.object.optional().anyMembers(),
    previousResponse: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
