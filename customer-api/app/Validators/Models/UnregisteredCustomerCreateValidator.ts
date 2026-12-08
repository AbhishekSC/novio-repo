import { rules, schema } from '@ioc:Adonis/Core/Validator';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import Utils from 'App/Utils/Utils';
import { RblNovioCreditCardStatusEnum } from 'Contracts/enums/CustomerCreditCard';

export default class UnregisteredCustomerCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.unique({ table: UnregisteredCustomer.table, column: 'mobile' }), rules.phone()]),
    code: schema.string.optional({ trim: true }, [
      rules.maxLength(20),
      rules.unique({ table: UnregisteredCustomer.table, column: 'code' }),
    ]),
    rblNovioLeadStatus: schema.enum.optional(Object.values(RblNovioCreditCardStatusEnum)),
    meta: schema.object.nullableAndOptional().members({
      showUpi: schema.string.optional(),
      showOnArrival: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.phone': 'Enter a valid mobile number',
    'mobile.unique': 'Mobile number already in use',
    'code.unique': 'Customer code already in use',
    'code.maxlength': 'Customer code can be maximum of {{ options.maxLength }} characters',
    'rblNovioLeadStatus.enum': 'Enter a valid rbl novio lead status',
    'meta.showUpi': 'Provide valid UPI input',
    'meta.showOnArrival': 'Provide valid OnArrival input',
  };
}
