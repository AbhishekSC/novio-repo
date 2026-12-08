import { schema, rules } from '@ioc:Adonis/Core/Validator';
import YesBankSimBinding from 'App/Models/YesBankSimBinding';
import Utils from 'App/Utils/Utils';

export default class YesBankSimBindingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: YesBankSimBinding.table, column: 'customerId' })]),
    mobile: schema.string.optional([rules.phone()]),
    deviceId: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Customer ID does not exist in the database.',
    'mobile.string': 'Mobile number should be a valid string.',
    'deviceId.string': 'Device ID should be a valid string.',
    'isConsentVerified.boolean': 'Consent verified must be a boolean value.',
  };
}
