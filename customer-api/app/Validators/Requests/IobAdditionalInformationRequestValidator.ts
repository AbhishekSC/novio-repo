import { rules, schema } from '@ioc:Adonis/Core/Validator';
import LenderMaster from 'App/Models/LenderMaster';
import Utils from 'App/Utils/Utils';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class IobAdditionalInformationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fatherName: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(20),
    ]),
    motherName: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(50),
    ]),
    highestQualification: schema.string({ trim: true }, [
      rules.exists({
        table: LenderMaster.table,
        column: LenderMaster.columnName('value'),
        where: { type: LenderMasterTypeEnum.EDUCATION_QUALIFICATION },
      }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'fatherName.required': "Father's name is required",
    'fatherName.alpha': "Father's name must only contain letters and spaces",
    'fatherName.minLength': "Father's name must be at least {{ options.minLength }} characters",
    'fatherName.maxLength': "Father's name must not exceed {{ options.maxLength }} characters",
    'motherName.required': "Mother's name is required",
    'motherName.alpha': "Mother's name must only contain letters and spaces",
    'motherName.minLength': "Mother's name must be at least {{ options.minLength }} characters",
    'motherName.maxLength': "Mother's name must not exceed {{ options.maxLength }} characters",
    'highestQualification.required': 'Highest qualification is required',
    'highestQualification.exists': 'Please select a valid highest qualification',
  };
}
