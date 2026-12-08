import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { IobEmploymentTypeEnum } from 'Contracts/enums/Iob';

export default class IobEmploymentDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    employmentType: schema.enum(Object.values(IobEmploymentTypeEnum)),
    monthlySalary: schema.number.optional([rules.unsigned(), rules.range(0, 10_00_000)]),
    annualIncome: schema.number.optional([rules.unsigned(), rules.range(0, 10_00_00_000)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'employmentType.required': 'Employment type is required',
    'employmentType.enum': 'Please select a valid employment type',
    'sourceOfIncome.required': 'Source of income is required',
    'monthlySalary.unsigned': 'Monthly salary must be a positive number',
    'monthlySalary.range': 'Monthly salary must be between 0 and 10,00,000',
    'annualIncome.unsigned': 'Annual income must be a positive number',
    'annualIncome.range': 'Annual income must be between 0 and 10,00,00,000',
  };
}
