import { beforeSave, column } from '@ioc:Adonis/Lucid/Orm';
import { UserCategoryEnum, ComponentDetailsType, ScreenViewType, AppThemeEnum } from 'Contracts/enums/ScreenView';
import BaseNumberIdModel from './BaseNumberIdModel';
import Env from '@ioc:Adonis/Core/Env';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import Utils from 'App/Utils/Utils';

export default class ScreenView extends BaseNumberIdModel {
  public static table = 'tbl_screen_views';

  @column()
  public id: number;

  @column()
  public userCategory: UserCategoryEnum;

  @column()
  public screen: CustomerScreenEnum;

  @column()
  public theme: AppThemeEnum;

  @column()
  public componentDetails: ComponentDetailsType;

  @beforeSave()
  public static async setTargetUrl(view: ScreenView): Promise<void> {
    const components = view.componentDetails.data;
    for (let index = 0; index < components.length; index++) {
      const currentComponent = components[index] as ScreenViewType;
      const targetUrl = currentComponent.data?.action?.targetUrl ?? '';
      if (currentComponent.data?.action?.targetUrl) {
        currentComponent.data.action.targetUrl = targetUrl.replace(
          'CREDILIO_CUSTOMER_BASE_URL',
          Env.get('CREDILIO_CUSTOMER_BASE_URL'),
        );
        view.componentDetails.data[index] = currentComponent;
      }
    }
  }

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
