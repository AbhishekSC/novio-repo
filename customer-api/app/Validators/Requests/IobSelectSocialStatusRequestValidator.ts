import { rules, schema } from '@ioc:Adonis/Core/Validator';
import LenderMaster from 'App/Models/LenderMaster';
import Utils from 'App/Utils/Utils';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class IobSelectSocialStatusRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    socialStatus: schema.string({ trim: true }, [
      rules.exists({
        table: LenderMaster.table,
        column: LenderMaster.columnName('value'),
        where: { type: LenderMasterTypeEnum.SOCIAL_STATUS },
      }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'socialStatus.required': 'Social status is required',
    'socialStatus.exists': 'Please select a valid social status',
  };
}
