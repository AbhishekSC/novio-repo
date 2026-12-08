import Component from 'App/Models/Component';
import Utils from 'App/Utils/Utils';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';

class ComponentService {
  public async getAll(): Promise<Component[]> {
    let data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.COMPONENTS);
    if (!data) {
      data = await Component.query().where('isActive', true);
      data = data.map((row: Component) => row.toObject());
      await Cache.viaStorage('redis')
        .tags(CacheKeyEnum.COMPONENTS)
        .put(CacheKeyEnum.COMPONENTS, data, CacheDurationEnum.ONE_DAY);
    }
    return data;
  }
}

export default new ComponentService();
