import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class CreateYesBankLeadV2RequestValidator {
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
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string.optional({ trim: true }, [rules.maxLength(150), rules.minLength(3)]),
    birthDate: schema.date.optional({ format: 'yyyy-MM-dd' }, [rules.age()]),
    employmentType: schema.enum(Object.values(CustomerEmploymentTypeEnum)),
    netMonthlySalary: schema.number.optional([
      rules.requiredWhen('isNetMonthlyIncomeRequired', '=', true),
      rules.unsigned(),
      rules.range(20000, 1000000),
    ]),
    annualIncome: schema.number.optional([
      rules.requiredWhen('isAnnualIncomeRequired', '=', true),
      rules.unsigned(),
      rules.range(600000, 99_99_999),
    ]),
    pincode: schema.number([rules.pincode()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'termsAndCondition.required': 'Please specify if terms and conditions are accepted or not',
    'pan.required': 'Pan is required',
    'pan.pan': 'Enter a valid PAN',
    'fullName.maxLength': 'Name can be max {{ options.maxLength }} characters long',
    'fullName.minLength': 'Name must be minimum {{ options.minLength }} characters long',
    'birthDate.date': 'Enter a valid date',
    'birthDate.age': 'You need to be at least 18 to apply',
    'employmentType.required': 'Employment type is required',
    'employmentType.enum': 'Enter a valid Employment type',
    'netMonthlySalary.range': 'Monthly Salary should be between 20,000 to 10,00,000',
    'netMonthlySalary.unsigned': 'Enter a valid Net monthly salary',
    'netMonthlySalary.requiredWhen': 'Net monthly salary is required',
    'annualIncome.range': 'Annual Income should be between 6,00,000 to 99,99,999',
    'annualIncome.unsigned': 'Enter a valid income as per annual ITR',
    'annualIncome.requiredWhen': 'income as per annual ITR is required',
    'pincode.required': 'Pincode is required',
    'pincode.pincode': 'Enter a valid pincode',
  };
}
