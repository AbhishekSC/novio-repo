import { rules, schema } from '@ioc:Adonis/Core/Validator';
import IobPincodeMaster from 'App/Models/IobPincodeMaster';
import Utils from 'App/Utils/Utils';

export default class IobAddressDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    permanentAddress: schema.object().members({
      addressLine1: schema.string({ trim: true }, [rules.minLength(5), rules.maxLength(50)]),
      addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
      pincode: schema.string({ trim: true }, [
        rules.pincode(),
        rules.exists({ table: IobPincodeMaster.table, column: IobPincodeMaster.columnName('pincode') }),
      ]),
    }),
    communicationAddress: schema.object().members({
      addressLine1: schema.string({ trim: true }, [rules.minLength(5), rules.maxLength(50)]),
      addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
      pincode: schema.string({ trim: true }, [
        rules.pincode(),
        rules.exists({ table: IobPincodeMaster.table, column: IobPincodeMaster.columnName('pincode') }),
      ]),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'permanentAddress.required': 'Permanent address is required',
    'permanentAddress.addressLine1.required': 'Permanent address line 1 is required',
    'permanentAddress.addressLine1.minLength':
      'Permanent address line 1 must be at least {{ options.minLength }} characters long',
    'permanentAddress.addressLine1.maxLength':
      'Permanent address line 1 must not exceed {{ options.maxLength }} characters',
    'permanentAddress.addressLine2.maxLength':
      'Permanent address line 2 must not exceed {{ options.maxLength }} characters',
    'permanentAddress.pincode.required': 'Permanent address pincode is required',
    'permanentAddress.pincode.pincode': 'Please provide a valid pincode',
    'permanentAddress.pincode.exists': 'Permanent address pincode is not servicable',
    'communicationAddress.required': 'Communication address is required',
    'communicationAddress.addressLine1.required': 'Communication address line 1 is required',
    'communicationAddress.addressLine1.minLength':
      'Communication address line 1 must be at least {{ options.minLength }} characters long',
    'communicationAddress.addressLine1.maxLength':
      'Communication address line 1 must not exceed {{ options.maxLength }} characters',
    'communicationAddress.addressLine2.maxLength':
      'Communication address line 2 must not exceed {{ options.maxLength }} characters',
    'communicationAddress.pincode.required': 'Communication address pincode is required',
    'communicationAddress.pincode.pincode': 'Please provide a valid pincode',
    'communicationAddress.pincode.exists': 'Communication address pincode is not servicable',
  };
}
