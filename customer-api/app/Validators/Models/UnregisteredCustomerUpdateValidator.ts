import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { RblNovioCreditCardStatusEnum } from 'Contracts/enums/CustomerCreditCard';

export default class UnregisteredCustomerUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number.optional([rules.phone()]),
    code: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    rblNovioLeadStatus: schema.enum.optional(Object.values(RblNovioCreditCardStatusEnum)),
    meta: schema.object.nullableAndOptional().members({
      showUpi: schema.string.optional(),
      showOnArrival: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.phone': 'Enter a valid mobile',
    'code.maxlength': 'Customer code can be maximum of {{ options.maxLength }} characters',
    'rblNovioLeadStatus.enum': 'Enter a valid rbl novio lead status',
    'meta.showUpi': 'Provide valid UPI input',
    'meta.showOnArrival': 'Provide valid OnArrival input',
  };
}
