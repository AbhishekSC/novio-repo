import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    employmentType: schema.string({ trim: true }, [rules.maxLength(25)]),
    netMonthlySalary: schema.number.optional([rules.unsigned(), rules.range(5000, 99_99_999)]),
    annualIncome: schema.number.optional([rules.unsigned(), rules.range(50000, 99_99_99_999)]),
    pincode: schema.number([rules.pincode()]),
    code: schema.string.optional([rules.maxLength(25)]),
    utmOrgCode: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
