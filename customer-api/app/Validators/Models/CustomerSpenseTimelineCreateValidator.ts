import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { SpenseEventCategoryEnum } from 'Contracts/enums/SbmSpense';

export default class CustomerSpenseTimelineCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.exists({
        table: Customer.table,
        column: Customer.columnName('id'),
      }),
    ]),
    eventName: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    status: schema.string.optional(),
    subStatus: schema.string.nullableAndOptional(),
    isSummaryProcessed: schema.boolean.optional(),
    eventCategory: schema.enum.optional(Object.values(SpenseEventCategoryEnum)),
    eventCreatedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please enter a valid customer id',
    'eventCategory.enum': 'Please enter a valid event category',
  };
}
