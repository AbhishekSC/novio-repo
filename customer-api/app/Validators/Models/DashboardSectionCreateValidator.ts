import { schema, rules } from '@ioc:Adonis/Core/Validator';
import DashboardSection from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';

export default class DashboardSectionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: DashboardSection.table, column: 'id' })]),
    section: schema.string(),
    backgroundImage: schema.string.nullable(),
    backgroundColor: schema.string.nullable(),
    heading: schema.object.nullable().members({
      text: schema.string(),
      highlightedText: schema.string.optional(),
    }),
    subHeading: schema.object.nullable().members({
      text: schema.string(),
      highlightedText: schema.string.optional(),
    }),
    isActive: schema.boolean(),
    order: schema.number(),
    meta: schema.object.optional().members({
      profilePicture: schema.string.optional(),
      displayText: schema.string.optional(),
      enableShowMore: schema.boolean.optional(),
      cta: schema.object.optional().members({
        text: schema.string.optional(),
        action: schema.object().anyMembers(),
      }),
      valuePackIds: schema.array.optional().members(schema.string({ trim: true })),
      productsData: schema.array.optional().members(schema.object().anyMembers()),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
