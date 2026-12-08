import { schema } from '@ioc:Adonis/Core/Validator';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    burnList: schema.array().members(
      schema.object().members({
        mobile_number: schema.string(),
        reward_burn: schema.number(),
      }),
    ),
    burnDate: schema.string(),
  });

  public messages = {};
}
