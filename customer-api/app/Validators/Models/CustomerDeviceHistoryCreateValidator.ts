import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';
import Utils from 'App/Utils/Utils';

export default class CustomerDeviceHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerDeviceHistory.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    deviceId: schema.string({ trim: true }, [rules.maxLength(50)]),
    platform: schema.string({ trim: true }, [rules.maxLength(20)]),
    deviceInfo: schema.object.optional().anyMembers(),
    androidId: schema.string.optional(),
    androidSetId: schema.string.optional(),
    androidAdvId: schema.string.optional(),
    appsFlyerId: schema.string.optional(),
    appInstanceId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'deviceId.required': 'Device Id is required',
    'platform.required': 'Platform required',
  };
}
