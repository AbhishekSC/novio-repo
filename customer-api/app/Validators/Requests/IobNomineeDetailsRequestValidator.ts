import { rules, schema } from '@ioc:Adonis/Core/Validator';
import IobPincodeMaster from 'App/Models/IobPincodeMaster';
import Utils from 'App/Utils/Utils';

export default class IobNomineeDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    nomineeFullName: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(30),
    ]),
    nomineeBirthDate: schema.date({ format: 'yyyy-MM-dd' }, [rules.age()]),
    relationshipWithNominee: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(1),
      rules.maxLength(50),
    ]),
    nomineeAddress: schema.object().members({
      addressLine1: schema.string({ trim: true }, [rules.minLength(10), rules.maxLength(102)]),
      pincode: schema.string({ trim: true }, [
        rules.pincode(),
        rules.exists({ table: IobPincodeMaster.table, column: IobPincodeMaster.columnName('pincode') }),
      ]),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'nomineeFullName.required': 'Full name is required',
    'nomineeFullName.alpha': 'Full name should only contain letters and spaces',
    'nomineeFullName.minLength': 'Full name should be at least {{ options.minLength }} characters long',
    'nomineeFullName.maxLength': 'Full name should not exceed {{ options.maxLength }} characters',
    'nomineeBirthDate.required': 'Birth date is required',
    'nomineeBirthDate.date': 'Birth date should be a valid date in yyyy-MM-dd format',
    'relationshipWithNominee.required': 'Relationship with nominee is required',
    'relationshipWithNominee.alpha': 'Relationship with nominee should only contain letters and spaces',
    'relationshipWithNominee.minLength':
      'Relationship with nominee should be at least {{ options.minLength }} characters long',
    'relationshipWithNominee.maxLength':
      'Relationship with nominee should not exceed {{ options.maxLength }} characters',
    'nomineeAddress.addressLine1.required': 'Address is required',
    'nomineeAddress.addressLine1.minLength': 'Address should be at least {{ options.minLength }} characters long',
    'nomineeAddress.addressLine1.maxLength': 'Address should not exceed {{ options.maxLength }} characters',
    'nomineeAddress.pincode.required': 'Pincode is required',
    'nomineeAddress.pincode.pincode': 'Invalid pincode',
    'nomineeAddress.pincode.exists': 'Pincode is not servicable',
  };
}
