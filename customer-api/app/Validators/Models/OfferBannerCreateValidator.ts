import { schema } from '@ioc:Adonis/Core/Validator';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class OfferBannerCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    image: schema.string(),
    screen: schema.enum(Object.values(CustomerScreenEnum)),
    target: schema.enum.optional(Object.values(OfferBannerTargetEnum)),
    targetUrl: schema.string.optional(),
    isActive: schema.boolean.optional(),
    type: schema.enum(Object.values(OfferBannerTypeEnum)),
    section: schema.enum.optional(Object.values(DashboardSectionEnum)),
    startDate: schema.date(),
    endDate: schema.date(),
    meta: schema.object.optional().members({
      specialOfferId: schema.string.optional({ trim: true }),
      heading: schema.string.optional({ trim: true }),
      background: schema.string.optional({ trim: true }),
      bannerPosition: schema.number.optional(),
    }),
    clearCache: schema.boolean(),
    order: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'id is required',
    'image.required': 'Image is required',
    'screen.required': 'Screen is required',
    'startDate.required': 'Start Date is required',
    'endDate.required': 'End Date is required',
    'type.required': 'Type is required',
    'type.enum': 'Please provide a valid type',
    'section.enum': 'Please provide a valid section',
    'screen.enum': 'Please provide a valid current screen',
    'target.enum': 'Please provide a valid target screen',
    'clearCache.required': 'Clear cache is required',
    'order.required': 'Enter a valid Order',
  };
}
