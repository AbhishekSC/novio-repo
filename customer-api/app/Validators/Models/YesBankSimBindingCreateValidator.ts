import { schema, rules } from '@ioc:Adonis/Core/Validator';
import YesBankSimBinding from 'App/Models/YesBankSimBinding';
import Utils from 'App/Utils/Utils';

export default class YesBankSimBindingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: YesBankSimBinding.table, column: 'customerId' })]),
    mobile: schema.number([rules.phone()]),
    deviceId: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Customer ID does not exist in the database.',
    'mobile.number': 'Mobile number should be a valid number.',
    'deviceId.required': 'Device ID is required.',
    'isConsentVerified.boolean': 'Consent verified must be a boolean value.',
  };
}
