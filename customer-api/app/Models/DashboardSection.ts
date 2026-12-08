import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import Utils from 'App/Utils/Utils';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';

export enum DashboardSectionEnum {
  NAV_BAR = 'NAV_BAR',
  HEADER_BANNER = 'HEADER_BANNER',
  PROMOTIONAL_BANNER = 'PROMOTIONAL_BANNER',
  EXPLORE_PRODUCTS = 'EXPLORE_PRODUCTS',
  VALUE_PACKS = 'VALUE_PACKS',
  CO_BRANDED_CREDIT_CARDS = 'CO_BRANDED_CREDIT_CARDS',
  FIXED_DEPOSIT = 'FIXED_DEPOSIT',
  OFFERS = 'OFFERS',
  PERSONAL_LOAN = 'PERSONAL_LOAN',
  RECOMMENDATION = 'RECOMMENDATION',
  CUSTOMER_CARE = 'CUSTOMER_CARE',
  TESTIMONIALS = 'TESTIMONIALS',
  FOOTER = 'FOOTER',
  TODO_ACTION = 'TODO_ACTION',
  REWARDS = 'REWARDS',
}

export type DashboardHeadingType = {
  text: string;
  highlightedText?: string;
};

export type HeaderMetaType = {
  title: string;
  appBarColor: string;
  appBarTextColor: string;
};

export type TargetType = {
  target: OfferBannerTargetEnum;
};

export type ActionType = TargetType & Partial<{ screen: CustomerScreenEnum; url: string } & HeaderMetaType>;

export type CtaType = {
  text: string;
  action: ActionType;
};

export type NovioProductsDataType = {
  order: number;
  text: string;
  icon: string;
  action: ActionType;
};

export type DashboardMetaType = {
  profilePicture?: string;
  displayText?: string;
  enableShowMore?: boolean;
  cta?: CtaType;
  valuePackIds?: string[];
  productsData?: NovioProductsDataType[];
};

export default class DashboardSection extends BaseNumberIdModel {
  public static table = 'tbl_dashboard_section';

  @column()
  public section: DashboardSectionEnum;

  @column()
  public backgroundImage: string;

  @column()
  public backgroundColor: string;

  @column()
  public heading: DashboardHeadingType;

  @column()
  public subHeading: DashboardHeadingType;

  @column()
  public isActive: boolean;

  @column()
  public order: number;

  @column()
  public meta: DashboardMetaType;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
