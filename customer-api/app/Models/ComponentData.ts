import { beforeSave, column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import { ComponentDataIdEnum, ComponentDataValuesType } from 'Contracts/enums/ScreenView';
import Env from '@ioc:Adonis/Core/Env';

export default class ComponentData extends BaseStringIdModel {
  public static table = 'tbl_component_data';

  @column()
  public id: ComponentDataIdEnum;

  @column()
  public isActive: boolean;

  @column()
  public values: ComponentDataValuesType;

  @beforeSave()
  public static async setTargetUrl(component: ComponentData): Promise<void> {
    const targetUrl = component.values.action?.targetUrl ?? '';
    if (targetUrl && component.values?.action?.targetUrl) {
      component.values.action.targetUrl = targetUrl.replace(
        'CREDILIO_CUSTOMER_BASE_URL',
        Env.get('CREDILIO_CUSTOMER_BASE_URL'),
      );
    }
  }
}
