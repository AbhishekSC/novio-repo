import { rules, schema } from '@ioc:Adonis/Core/Validator';
import IobPincodeMaster from 'App/Models/IobPincodeMaster';
import Utils from 'App/Utils/Utils';

export default class IobPincodeMasterRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pincode: schema.string({ trim: true }, [
      rules.exists({
        table: IobPincodeMaster.table,
        column: IobPincodeMaster.columnName('pincode'),
      }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pincode.required': 'Pincode is required',
    'pincode.exists': 'Please enter a valid pincode',
  };
}
