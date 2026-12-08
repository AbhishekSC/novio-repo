import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import {
  NovioAdminScreenEnum,
  CustomerDetailsMaskFieldEnum,
  CustomerSbmSummaryMaskFieldEnum,
  CustomerDcbSummaryMaskFieldEnum,
} from 'Contracts/enums/Admin';

export default class NovioAdminMaskLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    adminId: schema.number([rules.exists({ table: Admin.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    screen: schema.enum(Object.values(NovioAdminScreenEnum)),
    fieldName: schema.enum([
      ...Object.values(CustomerDetailsMaskFieldEnum),
      ...Object.values(CustomerSbmSummaryMaskFieldEnum),
      ...Object.values(CustomerDcbSummaryMaskFieldEnum),
    ]),
    responsePath: schema.string(),
    hasAccess: schema.boolean.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'adminId.required': 'Admin id is required',
    'adminId.exists': 'Please provide a valid admin id',
    'customerId.exists': 'Please provide a valid customer id',
    'screen.required': 'Screen is required',
    'screen.enum': 'Please provide a valid current screen',
    'fieldName.required': 'Field name is required',
    'fieldName.enum': 'Please provide a valid field name',
    'responsePath.required': 'Response path is required',
  };
}
