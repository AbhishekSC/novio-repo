import { schema } from '@ioc:Adonis/Core/Validator';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';

export default class DynamicDashboardSectionRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    all: schema.boolean.optional(),
    sections: schema.array.optional().members(schema.enum.optional(Object.values(DashboardSectionEnum))),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
