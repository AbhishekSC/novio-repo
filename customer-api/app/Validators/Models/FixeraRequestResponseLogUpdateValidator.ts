import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { FixeraStepEnum } from 'App/Libraries/Fixera/contracts';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class FixeraRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: Customer.queryColumn('id') })]),
    step: schema.enum(Object.values(FixeraStepEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
