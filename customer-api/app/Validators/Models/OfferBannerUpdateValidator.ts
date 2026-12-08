import { schema } from '@ioc:Adonis/Core/Validator';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Utils from 'App/Utils/Utils';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';

const currentScreenEnum = { ...RegistrationScreenEnum, ...CustomerScreenEnum };

export default class OfferBannerUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    image: schema.string.optional(),
    screen: schema.enum.optional(Object.values(currentScreenEnum)),
    target: schema.enum.optional(Object.values(CustomerScreenEnum)),
    targetUrl: schema.string.optional(),
    isActive: schema.boolean.optional(),
    type: schema.enum.optional(Object.values(OfferBannerTypeEnum)),
    section: schema.enum.optional(Object.values(DashboardSectionEnum)),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
    meta: schema.object.optional().members({
      specialOfferId: schema.string.optional({ trim: true }),
      heading: schema.string.optional({ trim: true }),
      background: schema.string.optional({ trim: true }),
      bannerPosition: schema.number.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.enum': 'Please provide a valid current screen',
    'target.enum': 'Please provide a valid target screen',
    'type.enum': 'Please provide a valid type',
    'section.enum': 'Please provide a valid section',
  };
}
