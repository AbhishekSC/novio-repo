import { DateTime } from 'luxon';

import _ from 'lodash';

import Mobile from 'App/Models/Mobile';
import OfferBanner from 'App/Models/OfferBanner';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import CustomerService from './CustomerService';
import { CustomerScreenEnum, DefaultBannerName } from 'Contracts/enums/Customer';
import CustomerEligibleOfferService from './CustomerEligibleOfferService';
import DynamicBanner from 'App/Models/DynamicBanner';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import Database from '@ioc:Adonis/Lucid/Database';

export type BannerResponseType = {
  image: string;
  screen: string;
  target?: string;
  targetUrl?: string;
  type?: string;
  clearCache: boolean;
  customerOfferId?: number;
  meta?: Record<string, unknown>;
  order: number;
  section?: string;
  createdAt: DateTime;
  campaignName?: string;
};

export type ScreenBannerResponseType = {
  image: string;
  screen: string;
  target?: string;
  targetUrl?: string;
  type?: string;
  customerOfferId?: number;
  meta?: Record<string, unknown>;
  order: number;
  startDate?: string;
  endDate?: string;
  campaignName?: string;
  createdAt: DateTime;
};

export type BannersResponseType = {
  header?: BannerResponseType;
  promotions?: BannerResponseType[];
  footer?: BannerResponseType;
};

export class OfferBannerService {
  public async getBanners(user: Mobile, screen: CustomerScreenEnum): Promise<BannersResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: user });

    const [banners, dynamicBanners] = await Promise.all([
      this.getBanner({ screen }),
      this.getDynamicBanner({ screen, customerId: customer.id }),
    ]);

    if (!dynamicBanners.length && !banners.length) {
      return {
        header: {} as BannerResponseType,
        promotions: [],
        footer: {} as BannerResponseType,
      };
    }

    const dynamicPromotions = dynamicBanners.filter((banner) => banner.type === OfferBannerTypeEnum.PROMOTIONS);
    const dynamicHeader = dynamicBanners.find((banner) => banner.type === OfferBannerTypeEnum.HEADER);

    if (dynamicHeader && !dynamicHeader.campaignName) {
      dynamicHeader.campaignName = DefaultBannerName;
    }
    const dynamicFooter = dynamicBanners.find((banner) => banner.type === OfferBannerTypeEnum.FOOTER);
    if (dynamicFooter && !dynamicFooter.campaignName) {
      dynamicFooter.campaignName = DefaultBannerName;
    }
    const header = banners.find((banner) => banner.type === OfferBannerTypeEnum.HEADER);
    let promotions = banners.filter((banner) => banner.type === OfferBannerTypeEnum.PROMOTIONS);
    const footer = banners.find((banner) => banner.type === OfferBannerTypeEnum.FOOTER);

    if (dynamicPromotions.length) {
      promotions = dynamicPromotions.concat(promotions);
    }

    const customerSpecialOffers = await CustomerEligibleOfferService.getCustomerSpecialOffers(customer, screen);
    if (customerSpecialOffers.length) {
      promotions = customerSpecialOffers.concat(promotions);
    }

    return {
      header: dynamicHeader ? dynamicHeader : header,
      promotions: _.orderBy(promotions, ['order'], ['asc']),
      footer: dynamicFooter ? dynamicFooter : footer,
    };
  }

  public async getBanner({
    screen,
    type,
    section,
  }: {
    type?: OfferBannerTypeEnum;
    screen: CustomerScreenEnum;
    section?: DashboardSectionEnum;
  }): Promise<BannerResponseType[]> {
    const today = DateTime.local().toString();
    return OfferBanner.query()
      .select(
        'image',
        'screen',
        'target',
        'targetUrl',
        'type',
        'clearCache',
        'meta',
        'order',
        'section',
        'createdAt',
        Database.raw(`CASE WHEN 1=1 THEN '${DefaultBannerName}' ELSE NULL END AS "campaignName"`),
      )
      .pojo<BannerResponseType>()
      .where('isActive', true)
      .andWhere('screen', screen)
      .if(section, (ifQuery) => {
        ifQuery.andWhere('section', section as DashboardSectionEnum);
      })
      .if(type, (ifQuery) => {
        ifQuery.andWhere('type', type as OfferBannerTypeEnum);
      })
      .andWhere('startDate', '<=', today)
      .andWhere('endDate', '>=', today)
      .orderBy('order');
  }

  public async getDynamicBanner({
    screen,
    type,
    customerId,
    section,
  }: {
    screen: CustomerScreenEnum;
    type?: OfferBannerTypeEnum;
    section?: DashboardSectionEnum;
    customerId: number;
  }): Promise<BannerResponseType[]> {
    const today = DateTime.local().toString();
    const banners = await DynamicBanner.query()
      .select(
        'image',
        'screen',
        'target',
        'targetUrl',
        'type',
        'clearCache',
        'meta',
        'order',
        'section',
        'createdAt',
        'campaignName',
      )
      .where('isActive', true)
      .andWhere('screen', screen)
      .andWhere('customerId', customerId)
      .if(type, (ifQuery) => {
        ifQuery.andWhere('type', type as OfferBannerTypeEnum);
      })
      .if(section, (ifQuery) => {
        ifQuery.andWhere('section', section as DashboardSectionEnum);
      })
      .andWhere('startDate', '<=', today)
      .andWhere('endDate', '>=', today)
      .orderBy('order');
    return this.getSortedBanners(banners);
  }

  public getSortedBanners(banners: BannerResponseType[]): BannerResponseType[] {
    const uniqueBanners: Map<string, BannerResponseType> = new Map();

    banners
      .sort((a, b) => {
        if (a.order === b.order && a.screen === b.screen && a.type === b.type && a.section === b.section) {
          return b.createdAt.toMillis() - a.createdAt.toMillis();
        }
        return a.order - b.order;
      })
      .forEach((banner) => {
        const uniqueKey = JSON.stringify({
          order: banner.order,
          screen: banner.screen,
          type: banner.type,
          section: banner.section,
        });
        if (!uniqueBanners.has(uniqueKey)) {
          uniqueBanners.set(uniqueKey, banner);
        }
      });

    return Array.from(uniqueBanners.values());
  }

  public async getMultipleDynamicBanner({
    screen,
    type,
    customerId,
  }: {
    screen: CustomerScreenEnum;
    type?: OfferBannerTypeEnum;
    section?: DashboardSectionEnum;
    customerId: number;
  }): Promise<ScreenBannerResponseType[]> {
    const today = DateTime.local().toString();
    const banners = await DynamicBanner.query()
      .pojo<ScreenBannerResponseType>()
      .select([
        `${DynamicBanner.queryColumn('id')} as id`,
        `${DynamicBanner.queryColumn('image')} as image`,
        `${DynamicBanner.queryColumn('screen')} as screen`,
        `${DynamicBanner.queryColumn('target')} as target`,
        `${DynamicBanner.queryColumn('targetUrl')} as targetUrl`,
        `${DynamicBanner.queryColumn('startDate')} as startDate`,
        `${DynamicBanner.queryColumn('endDate')} as endDate`,
        `${DynamicBanner.queryColumn('meta')} as meta`,
        `${DynamicBanner.queryColumn('campaignName')} as campaignName`,
        `${DynamicBanner.queryColumn('createdAt')} as createdAt`,
      ])
      .where('isActive', true)
      .andWhere('screen', screen)
      .andWhere('customerId', customerId)
      .andWhereRaw(`${DynamicBanner.queryColumn('meta')} ->> 'height' IS NOT NULL`)
      .andWhereRaw(`${DynamicBanner.queryColumn('meta')} ->> 'width' IS NOT NULL`)
      .andWhere('type', type as OfferBannerTypeEnum)
      .andWhere('startDate', '<=', today)
      .andWhere('endDate', '>=', today)
      .orderBy('order');

    return this.checkSize(banners);
  }

  private checkSize(banners: ScreenBannerResponseType[]): ScreenBannerResponseType[] {
    if (!banners.length) {
      return [];
    }
    const { meta } = banners[0];
    const { height: refHeight, width: refWidth } = meta as Record<string, unknown>;
    const areAllBannerSameSize = banners.every(
      (dynamicBanner) => dynamicBanner.meta?.height === refHeight && dynamicBanner.meta?.width === refWidth,
    );
    return areAllBannerSameSize ? banners : [];
  }
}

export default new OfferBannerService();
