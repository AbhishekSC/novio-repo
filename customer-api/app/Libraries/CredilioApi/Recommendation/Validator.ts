import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    mobile: schema.number([rules.phone()]),
    pincode: schema.number.optional(),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    netMonthlySalary: schema.number.optional(),
    annualIncome: schema.number.optional(),
    cardId: schema.string.optional(),
    source: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
