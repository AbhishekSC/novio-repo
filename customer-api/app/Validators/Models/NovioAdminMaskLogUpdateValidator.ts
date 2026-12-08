import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import {
  NovioAdminScreenEnum,
  CustomerDetailsMaskFieldEnum,
  CustomerSbmSummaryMaskFieldEnum,
  CustomerDcbSummaryMaskFieldEnum,
} from 'Contracts/enums/Admin';

export default class NovioAdminMaskLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    screen: schema.enum.optional(Object.values(NovioAdminScreenEnum)),
    fieldName: schema.enum.optional(
      Object.values([
        ...Object.values(CustomerDetailsMaskFieldEnum),
        ...Object.values(CustomerSbmSummaryMaskFieldEnum),
        ...Object.values(CustomerDcbSummaryMaskFieldEnum),
      ]),
    ),
    hasAccess: schema.boolean.optional(),
    responsePath: schema.string.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please provide a valid customer id',
    'screen.enum': 'Please provide a valid current screen',
    'fieldName.enum': 'Please provide a valid field name',
  };
}
