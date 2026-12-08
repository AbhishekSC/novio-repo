import { rules, schema } from '@ioc:Adonis/Core/Validator';
import LenderMaster from 'App/Models/LenderMaster';
import Utils from 'App/Utils/Utils';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class IobBasicInformationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    maritalStatus: schema.string({ trim: true }, [
      rules.exists({
        table: LenderMaster.table,
        column: LenderMaster.columnName('value'),
        where: { type: LenderMasterTypeEnum.MARITAL_STATUS },
      }),
    ]),
    spouseName: schema.string.optional({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(50),
      rules.requiredWhen('maritalStatus', '=', 'MARRIED'),
    ]),
    gender: schema.string({ trim: true }, [
      rules.exists({
        table: LenderMaster.table,
        column: LenderMaster.columnName('value'),
        where: { type: LenderMasterTypeEnum.GENDER },
      }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'maritalStatus.required': 'Marital status is required',
    'maritalStatus.exists': 'Please provide a valid marital status',
    'spouseName.minLength': 'Spouse name must be at least 2 characters',
    'spouseName.maxLength': 'Spouse name must not exceed 50 characters',
    'spouseName.alpha': 'Spouse name must only contain letters and spaces',
    'spouseName.requiredWhen': 'Spouse name is required',
    'gender.exists': 'Please provide a valid gender',
  };
}
