import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PanDetail from 'App/Models/PanDetail';
import Utils from 'App/Utils/Utils';

export default class PanDetailCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: PanDetail.table, column: 'id' })]),
    pan: schema.string({ trim: true }, [rules.pan(), rules.unique({ table: PanDetail.table, column: 'pan' })]),
    identityResponse: schema.object.optional().anyMembers(),
    panResponse: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'pan.unique': 'PAN already in use',
  };
}
