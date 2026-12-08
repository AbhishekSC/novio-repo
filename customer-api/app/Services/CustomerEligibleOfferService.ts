import _ from 'lodash';

import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';
import SpecialOffer, { DealDataType } from 'App/Models/SpecialOffer';
import Customer from 'App/Models/Customer';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { CustomerScreenEnum, DefaultBannerName } from 'Contracts/enums/Customer';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';

class CustomerEligibleOfferService {
  public async getCustomerSpecialOffers(customer: Customer, screen: CustomerScreenEnum): Promise<BannerResponseType[]> {
    const specialOfferBanners = await OfferBannerService.getDynamicBanner({
      customerId: customer.id,
      screen,
      type: OfferBannerTypeEnum.SPECIAL_OFFERS,
    });

    const specialOfferIds = _.filter(
      _.map(specialOfferBanners, (specialOfferBanner) => specialOfferBanner?.meta?.specialOfferId as string),
      (specialOfferId) => !!specialOfferId,
    );

    const customerSpecialOffers: BannerResponseType[] = [];

    const customerEligibleOffers = await CustomerEligibleOffer.query()
      .pojo<{
        id: number;
        specialOfferId: string;
        specialOfferType: SpecialOfferTypeEnum;
        specialOfferData: DealDataType;
      }>()
      .select([
        `${CustomerEligibleOffer.queryColumn('id')} as id`,
        `${CustomerEligibleOffer.queryColumn('specialOfferId')} as specialOfferId`,
        `${SpecialOffer.queryColumn('type')} as specialOfferType`,
        `${SpecialOffer.queryColumn('offerData')} as specialOfferData`,
      ])
      .innerJoin(
        SpecialOffer.table,
        SpecialOffer.queryColumn('id'),
        CustomerEligibleOffer.queryColumn('specialOfferId'),
      )
      .where(CustomerEligibleOffer.queryColumn('customerId'), customer.id)
      .andWhere(CustomerEligibleOffer.queryColumn('isAvailed'), false)
      .andWhereIn(SpecialOffer.queryColumn('id'), specialOfferIds)
      .andWhere(SpecialOffer.queryColumn('isActive'), true);

    const customerPurchasedValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customer.id)
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    const purchasedValuePackIds = customerPurchasedValuePacks.map(
      (purchasedValuePack) => purchasedValuePack.valuePackId,
    );

    for (const customerOffer of customerEligibleOffers) {
      const specialOfferBanner = _.find(
        specialOfferBanners,
        (specialOfferBanner) => specialOfferBanner?.meta?.specialOfferId === customerOffer.specialOfferId,
      );

      if (specialOfferBanner && customerOffer.specialOfferType === SpecialOfferTypeEnum.VALUE_PACK) {
        let specialOfferValuePackIds: string[] = [];
        if (customerOffer?.specialOfferData?.valuePacks?.length) {
          specialOfferValuePackIds = customerOffer.specialOfferData.valuePacks.map(
            (offerValuePack) => offerValuePack.id,
          );
        }

        specialOfferValuePackIds = specialOfferValuePackIds.filter(
          (offerValuePackId) => !purchasedValuePackIds.includes(offerValuePackId),
        );

        if (!specialOfferValuePackIds.length) {
          continue;
        }

        customerSpecialOffers.push({
          image: specialOfferBanner.image,
          screen: specialOfferBanner.screen,
          target: specialOfferBanner.target,
          targetUrl: specialOfferBanner.targetUrl,
          type: specialOfferBanner.type,
          clearCache: specialOfferBanner.clearCache,
          customerOfferId: customerOffer.id,
          order: specialOfferBanner.order,
          createdAt: specialOfferBanner.createdAt,
          campaignName: specialOfferBanner?.campaignName || DefaultBannerName,
        });
      }
    }

    return customerSpecialOffers;
  }
}

export default new CustomerEligibleOfferService();
