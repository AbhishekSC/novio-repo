import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';

export default class CustomerDeviceCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerDevice.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    token: schema.string.optional({ trim: true }, [rules.maxLength(250)]),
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
