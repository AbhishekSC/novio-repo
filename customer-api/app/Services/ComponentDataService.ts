import Utils from 'App/Utils/Utils';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import ComponentData from 'App/Models/ComponentData';
import { DateTime } from 'luxon';
import { ComponentDataIdEnum } from 'Contracts/enums/ScreenView';

class ComponentDataService {
  public async getAll(): Promise<ComponentData[]> {
    let data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.COMPONENT_DATA);

    if (!data) {
      data = await ComponentData.query().where('isActive', true);
      data = data
        .map((row: ComponentData) => row.toObject())
        .filter((component: ComponentData) => {
          if (component.values.startDate && component.values.endDate) {
            const now = DateTime.now();
            const startDate = DateTime.fromISO(component.values.startDate);
            const endDate = DateTime.fromISO(component.values.endDate);
            return startDate <= now && endDate >= now;
          }
          return true;
        });
      await Cache.viaStorage('redis')
        .tags(CacheKeyEnum.COMPONENT_DATA)
        .put(CacheKeyEnum.COMPONENT_DATA, data, CacheDurationEnum.ONE_HOUR);
    }
    return data;
  }

  public async getComponentsDataByIds(componentIds: ComponentDataIdEnum[]): Promise<ComponentData[]> {
    const data = await this.getAll();
    return data.filter((componentData) => componentIds.includes(componentData.id));
  }
}

export default new ComponentDataService();
