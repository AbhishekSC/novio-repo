import CreditCardNetwork from 'App/Models/CreditCardNetwork';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import { CreditCardNetworkResponseType } from 'Contracts/types/CreditCardNetwork';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import _ from 'lodash';
import Utils from 'App/Utils/Utils';

class CreditCardNetworkService {
  public async getAllCreditCardNetwork(): Promise<CreditCardNetwork[]> {
    let mappings = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.CREDIT_CARD_NETWORK);
    if (!mappings) {
      mappings = await CreditCardNetwork.query().orderBy('order', 'asc');

      mappings = mappings.map((mapping: CreditCardNetwork) => mapping.toObject());

      await Cache.tags(CacheKeyEnum.CREDIT_CARD_NETWORK).put(
        CacheKeyEnum.CREDIT_CARD_NETWORK,
        mappings,
        CacheDurationEnum.ONE_DAY,
      );
    }
    return mappings;
  }

  public async getAllActiveCardNetworks(): Promise<CreditCardNetworkResponseType[]> {
    let mapping = await this.getAllCreditCardNetwork();

    mapping = _.filter(mapping, (creditCardNetwork: CreditCardNetwork) => !!creditCardNetwork.isActive);

    return mapping.map((creditCardNetwork) => ({
      id: creditCardNetwork.id,
      name: creditCardNetwork.name,
      image: creditCardNetwork.image,
    }));
  }
}

export default new CreditCardNetworkService();
