import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PanDetail from 'App/Models/PanDetail';
import Utils from 'App/Utils/Utils';

export default class PanDetailUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    pan: schema.string.optional({ trim: true }, [
      rules.pan(),
      rules.unique({ table: PanDetail.table, column: 'pan', whereNot: { id: this.refs.id } }),
    ]),
    identityResponse: schema.object.optional().anyMembers(),
    panResponse: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'pan.unique': 'PAN already in use',
  };
}
