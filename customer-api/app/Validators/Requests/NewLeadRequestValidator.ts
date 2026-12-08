import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class NewLeadRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    employmentType: schema.string({ trim: true }, [rules.maxLength(25)]),
    netMonthlySalary: schema.number.optional([
      rules.unsigned(),
      rules.range(5000, 99_99_999),
      rules.requiredWhen('employmentType', '=', CustomerEmploymentTypeEnum.SALARIED),
    ]),
    annualIncome: schema.number.optional([
      rules.unsigned(),
      rules.range(50000, 99_99_99_999),
      rules.requiredWhen('employmentType', 'in', [
        CustomerEmploymentTypeEnum.SELF_EMPLOYED,
        CustomerEmploymentTypeEnum.SELF_EMPLOYED_PROFESSIONAL,
        CustomerEmploymentTypeEnum.SELF_EMPLOYED_BUSINESS,
      ]),
    ]),
    pincode: schema.number([rules.pincode()]),
    pan: schema.string.optional({ trim: true }, [rules.regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'employmentType.required': 'Employment type is required',
    'employmentType.maxLength': 'Employment type should not exceed 25 characters',
    'netMonthlySalary.unsigned': 'Net monthly salary must be a positive number',
    'netMonthlySalary.range': 'Net monthly salary must be between ₹5,000 and ₹99,99,999',
    'netMonthlySalary.requiredWhen': 'Net monthly salary is required for salaried customers',
    'annualIncome.unsigned': 'Annual income must be a positive number',
    'annualIncome.range': 'Annual income must be between ₹50,000 and ₹99,99,99,999',
    'annualIncome.requiredWhen': 'Annual income is required for self-employed customers',
    'pincode.required': 'Pincode is required',
    'pincode.pincode': 'Please provide a valid pincode',
  };
}
