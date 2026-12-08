import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DashboardSectionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    section: schema.string.optional(),
    backgroundImage: schema.string.nullable(),
    backgroundColor: schema.string.nullable(),
    heading: schema.object.nullable().members({
      text: schema.string.optional(),
      highlightedText: schema.string.optional(),
    }),
    subHeading: schema.object.nullable().members({
      text: schema.string.optional(),
      highlightedText: schema.string.optional(),
    }),
    isActive: schema.boolean.optional(),
    order: schema.number.optional(),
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
