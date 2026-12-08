import { column } from '@ioc:Adonis/Lucid/Orm';
import { ComponentTypeEnum, ComponentDataType } from 'Contracts/enums/ScreenView';
import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';

export default class Component extends BaseNumberIdModel {
  public static table = 'tbl_components';

  @column()
  public id: number;

  @column()
  public type: ComponentTypeEnum;

  @column()
  public data: ComponentDataType;

  @column()
  public platform: string;

  @column()
  public isActive: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
