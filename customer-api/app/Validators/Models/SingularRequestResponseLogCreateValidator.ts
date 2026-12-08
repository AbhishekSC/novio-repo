import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import SingularRequestResponseLog from 'App/Models/SingularRequestResponseLog';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import Customer from 'App/Models/Customer';

export default class SingularRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SingularRequestResponseLog.table, column: 'id' })]),
    step: schema.enum(Object.values(SingularEventEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
