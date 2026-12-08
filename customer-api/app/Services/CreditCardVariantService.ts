import _ from 'lodash';

import CreditCardVariant from 'App/Models/CreditCardVariant';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CreditCardVariantResponseType } from 'Contracts/types/CreditCardVariant';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { defaultCreditCardVariantImage } from 'Contracts/constants/creditCard';
import Utils from 'App/Utils/Utils';

class CreditCardVariantService {
  public async getAllCardVariants(): Promise<CreditCardVariant[]> {
    let mappings = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.CREDIT_CARD_VARIANTS);
    if (!mappings) {
      mappings = await CreditCardVariant.query();

      mappings = mappings.map((mapping: CreditCardVariant) => mapping.toObject());

      await Cache.tags(CacheKeyEnum.CREDIT_CARD_VARIANTS).put(
        CacheKeyEnum.CREDIT_CARD_VARIANTS,
        mappings,
        CacheDurationEnum.ONE_DAY,
      );
    }
    return mappings;
  }

  public async filterAllActiveCardVariants({
    term,
    lenderId,
  }: {
    term: string;
    lenderId: LenderEnum;
  }): Promise<CreditCardVariantResponseType[]> {
    let creditCardVariants = await this.getAllCardVariants();

    creditCardVariants = _.filter(creditCardVariants, (variant: CreditCardVariant) => variant.isActive);

    if (term) {
      creditCardVariants = _.filter(creditCardVariants, (variant: CreditCardVariant) =>
        variant.name.toLowerCase().includes(term.toLowerCase()),
      );
    }

    if (lenderId) {
      creditCardVariants = _.filter(creditCardVariants, (variant: CreditCardVariant) => variant.lenderId === lenderId);
    }

    creditCardVariants = _.orderBy(creditCardVariants, 'id', 'asc');

    return _.map(creditCardVariants, (creditCardVariant) => ({
      id: creditCardVariant.id,
      lenderId: creditCardVariant.lenderId,
      name: creditCardVariant.name,
      isActive: creditCardVariant.isActive,
      image: creditCardVariant.image ?? defaultCreditCardVariantImage,
      savings: creditCardVariant.savings,
    }));
  }
}

export default new CreditCardVariantService();
