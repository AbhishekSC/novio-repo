import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { RetentionChannelEnum } from 'Contracts/enums/Admin';

export default class AdminCustomerRetentionLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    adminId: schema.number([rules.exists({ table: Admin.table, column: 'id' })]),
    ipAddress: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    retentionChannel: schema.enum(Object.values(RetentionChannelEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Enter a valid Customer id',
    'adminId.required': 'Admin id is required',
    'adminId.exists': 'Enter a valid Admin id',
    'retentionChannel.required': 'Retention channel is required',
    'retentionChannel.enum': 'Enter a valid Retention channel',
  };
}
