import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Counter from 'App/Models/Counter';
import Utils from 'App/Utils/Utils';

export default class CounterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    value: schema.number.optional(),
    hash: schema.string.optional({ trim: true }, [
      rules.maxLength(100),
      rules.unique({ table: Counter.table, column: 'hash', whereNot: { id: this.refs.id } }),
    ]),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    value: 'Please provide valid counter value',
    hash: 'Please provide valid counter hash',
    meta: 'Please provide meta for generating hash',
  };
}
