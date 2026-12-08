import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseEnhancedModel from './BaseEnhancedModel';

export default class BaseNumberIdModel extends BaseEnhancedModel {
  @column({ isPrimary: true })
  public id: number;
}
