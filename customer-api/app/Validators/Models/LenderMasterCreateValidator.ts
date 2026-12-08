import { schema, rules } from '@ioc:Adonis/Core/Validator';
import LenderMaster from 'App/Models/LenderMaster';

import Utils from 'App/Utils/Utils';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';

export default class LenderMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({}, [rules.unique({ table: LenderMaster.table, column: LenderMaster.columnName('id') })]),
    type: schema.enum(Object.values(LenderMasterTypeEnum)),
    name: schema.string({ trim: true }),
    value: schema.string({ trim: true }),
    code: schema.string({ trim: true }),
    order: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
