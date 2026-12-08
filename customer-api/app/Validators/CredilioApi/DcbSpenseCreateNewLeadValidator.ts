import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import Utils from 'App/Utils/Utils';
import { EmailSourceEnum } from 'Contracts/enums/Customer';
import { DcbSpenseModuleEnum } from 'Contracts/enums/DcbSpense';

export default class DcbSpenseCreateNewLeadValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    termsAndCondition: schema.boolean(),
    email: schema.string({ trim: true }, [
      rules.email(),
      rules.normalizeEmail({ gmailRemoveDots: false }),
      rules.minLength(7),
      rules.maxLength(40),
      rules.unique({ table: Customer.table, column: 'email', whereNot: { id: this.refs.customerId } }),
      rules.unique({
        table: DcbCustomerDetail.table,
        column: 'email',
        whereNot: { customer_id: this.refs.customerId },
      }),
    ]),
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    birthDate: schema.date({ format: 'dd/MM/yyyy' }, [rules.age()]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    moduleType: schema.enum(Object.values(DcbSpenseModuleEnum)),
    emailSource: schema.enum(Object.values(EmailSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'termsAndCondition.required': 'Please specify if terms and conditions are accepted or not',
    'email.required': 'Email is required',
    'email.email': 'Enter a valid Email',
    'email.unique': 'Email is already in use',
    'email.maxLength': 'Email Id should be max {{ options.maxLength }} characters',
    'email.minLength': 'Email Id should be at least {{ options.minLength }} characters',
    'birthDate.date': 'Enter a valid Date of Birth',
    birthDate: 'Enter a valid Date of Birth',
    'fullName.name': 'Enter a valid Name',
    'lastName.name': 'Enter a valid Last Name',
    'moduleType.required': 'Module type is required',
    'moduleType.enum': 'Please Enter a valid module type',
    'emailSource.enum': 'Please enter a valid email source',
  };
}
