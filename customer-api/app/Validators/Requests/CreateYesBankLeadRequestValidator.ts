import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class CreateYesBankLeadRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(
    Object.assign(this.data, {
      isAnnualIncomeRequired:
        this.data.employmentType !== CustomerEmploymentTypeEnum.NOT_WORKING &&
        [CustomerEmploymentTypeEnum.SELF_EMPLOYED, CustomerEmploymentTypeEnum.SELF_EMPLOYED_PROFESSIONAL].includes(
          this.data?.employmentType as CustomerEmploymentTypeEnum,
        ),

      isNetMonthlyIncomeRequired:
        this.data?.employmentType !== CustomerEmploymentTypeEnum.NOT_WORKING &&
        [CustomerEmploymentTypeEnum.SALARIED].includes(this.data?.employmentType as CustomerEmploymentTypeEnum),
    }),
  );

  public schema = schema.create({
    termsAndCondition: schema.boolean(),
    pincode: schema.number.optional([rules.pincode()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    annualIncome: schema.number.optional([
      rules.requiredWhen('isAnnualIncomeRequired', '=', true),
      rules.unsigned(),
      rules.range(0, 100000000),
    ]),
    netMonthlySalary: schema.number.optional([
      rules.requiredWhen('isNetMonthlyIncomeRequired', '=', true),
      rules.unsigned(),
      rules.range(0, 1000000),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'termsAndCondition.required': 'Please specify if terms and conditions are accepted or not',
    'pincode.required': 'Pincode is required',
    'pan.required': 'Pan is required',
    'employmentType.required': 'Employment type is required',
    'employmentType.enum': 'Enter a valid Employment type',
    'annualIncome.range': 'Annual Income should be between 0 to 10,00,00,000',
    'annualIncome.unsigned': 'Enter a valid income as per annual ITR',
    'annualIncome.requiredWhen': 'income as per annual ITR is required',
    'netMonthlySalary.range': 'Monthly Salary should be between 0 to 10,00,000',
    'netMonthlySalary.unsigned': 'Enter a valid Net monthly salary',
    'netMonthlySalary.requiredWhen': 'Net monthly salary is required',
  };
}
