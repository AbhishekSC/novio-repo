import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    netMonthlySalary: schema.number.optional([rules.range(5000, 99_99_999)]),
    annualIncome: schema.number.optional([rules.range(50000, 99_99_99_999)]),
    pincode: schema.number.optional([rules.pincode()]),
    creditCardMasterId: schema.string({ trim: true }),
    code: schema.string.optional([rules.maxLength(25)]),
    utmOrgCode: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
