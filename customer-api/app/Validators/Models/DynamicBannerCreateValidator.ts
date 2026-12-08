import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class DynamicBannerCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    image: schema.string(),
    screen: schema.enum(Object.values(CustomerScreenEnum)),
    target: schema.enum.optional(Object.values(OfferBannerTargetEnum)),
    targetUrl: schema.string.optional(),
    isActive: schema.boolean.optional(),
    type: schema.enum(Object.values(OfferBannerTypeEnum)),
    campaignName: schema.string(),
    section: schema.enum.optional(Object.values(DashboardSectionEnum)),
    startDate: schema.date(),
    endDate: schema.date(),
    clearCache: schema.boolean(),
    order: schema.number(),
    meta: schema.object.optional().members({
      specialOfferId: schema.string.optional({ trim: true }),
      height: schema.number.optional(),
      width: schema.number.optional(),
      bannerName: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'id is required',
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Customer Id should be valid',
    'image.required': 'Image is required',
    'screen.required': 'Screen is required',
    'campaignName.required': 'campaign name is required',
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
