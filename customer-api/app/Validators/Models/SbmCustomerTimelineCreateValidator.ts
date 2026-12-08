import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';

export default class SbmCustomerTimelineCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: Customer.columnName('id') })]),
    status: schema.enum(Object.values(CredilioGildStatusEnum)),
    subStatus: schema.string(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'status.required': 'Status is required',
    'status.enum': 'Please enter a valid status',
    'subStatus.required': 'Sub status Id is required',
    'subStatus.enum': 'Please enter a valid sub status',
  };
}
