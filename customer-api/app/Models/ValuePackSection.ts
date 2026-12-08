import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export enum ValuePackSectionEnum {
  HEADER = 'HEADER',
  VALUE_PACK_LIST = 'VALUE_PACK_LIST',
  VALUE_PACK_SCROLL_LIST = 'VALUE_PACK_SCROLL_LIST',
  IMAGE_FILTER = 'IMAGE_FILTER',
  PROMOTIONAL_BANNER = 'PROMOTIONAL_BANNER',
}

export default class ValuePackSection extends BaseNumberIdModel {
  public static table = 'tbl_value_pack_sections';

  @column()
  public sectionName: string;

  @column()
  public isActive: boolean;

  @column()
  public meta: Record<string, unknown>;
}
