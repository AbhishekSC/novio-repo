import _ from 'lodash';

import Lender from 'App/Models/Lender';
import { LenderResponseType } from 'Contracts/types/Lender';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import Utils from 'App/Utils/Utils';

class LenderService {
  public async getAllLenders(): Promise<Lender[]> {
    let mappings = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.LENDERS);
    if (!mappings) {
      mappings = await Lender.query();

      mappings = mappings.map((mapping: Lender) => mapping.toObject());

      await Cache.tags(CacheKeyEnum.LENDERS).put(CacheKeyEnum.LENDERS, mappings, CacheDurationEnum.ONE_DAY);
    }
    return mappings;
  }

  public async getActiveLendersByName({ term }: { term: string }): Promise<LenderResponseType[]> {
    const lenders = await this.getAllLenders();
    return (
      _.chain(lenders)
        .filter((lender: Lender) => {
          if (!lender.isActive) {
            return false;
          }
          if (term) {
            return lender.name.toLowerCase().includes(term.toLowerCase());
          }
          return true;
        })
        .map((lender) => ({
          id: lender.id,
          name: lender.name,
          shortName: lender.shortName,
          isActive: lender.isActive,
          icon: lender.icon,
        }))
        .orderBy('name', 'asc')
        .value() ?? []
    );
  }
}

export default new LenderService();
