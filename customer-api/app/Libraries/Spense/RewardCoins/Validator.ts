import { schema } from '@ioc:Adonis/Core/Validator';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    limit: schema.number(),
    page: schema.number(),
    date: schema.string(),
  });

  public messages = {};
}
