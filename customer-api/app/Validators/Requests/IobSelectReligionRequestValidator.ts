import { rules, schema } from '@ioc:Adonis/Core/Validator';
import LenderMaster from 'App/Models/LenderMaster';
import Utils from 'App/Utils/Utils';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class IobSelectReligionRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    religion: schema.string({ trim: true }, [
      rules.exists({
        table: LenderMaster.table,
        column: LenderMaster.columnName('value'),
        where: { type: LenderMasterTypeEnum.RELIGION },
      }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'religion.required': 'Religion is required',
    'religion.exists': 'Please select a valid religion',
  };
}
