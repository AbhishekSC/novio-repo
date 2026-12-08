import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { CustomerSbmSummaryTimelineEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';

export default class CustomerSbmSummaryTimelineUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    type: schema.enum.optional(Object.values(CustomerSbmSummaryTimelineEnum)),
    event: schema.enum.optional(Object.values(SpenseEventNamesEnum)),
    eventData: schema.object.nullableAndOptional().members({
      creditUtilization: schema.number.optional(),
    }),
    customerSpenseTimelineId: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please provide a valid customer id',
    'event.enum': 'Enter a valid Event',
    'type.enum': 'Enter a valid type',
  };
}
