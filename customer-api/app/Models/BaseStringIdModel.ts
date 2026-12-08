import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseEnhancedModel from './BaseEnhancedModel';

export default class BaseStringIdModel extends BaseEnhancedModel {
  public get disableIdGeneration(): boolean {
    return true;
  }

  @column({ isPrimary: true })
  public id: string;
}
