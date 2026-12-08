import Mobile from 'App/Models/Mobile';
import CustomerReview, { ReviewEntityNameEnum } from 'App/Models/CustomerReview';
import CustomerService from './CustomerService';
import Database from '@ioc:Adonis/Lucid/Database';
import { PurchasedValuePackApiResponseType, ValuePackType } from 'Contracts/types/ValuePack';
import _ from 'lodash';
import ValuePackService from './ValuePackService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Utils from 'App/Utils/Utils';
import {
  DevValuePackMapping,
  DefaultValuePackRating,
  ProdValuePackMapping,
  DefaultValuePackRatingCount,
} from 'Contracts/constants/ValuePack';

export type CustomerReviewRequestType = {
  entityName: ReviewEntityNameEnum;
  entityId: string;
  rating: number;
  comment?: string;
};

export class CustomerReviewService {
  public async addCustomerReview(mobile: Mobile, body: CustomerReviewRequestType): Promise<CustomerReview | null> {
    const customer = await CustomerService.getCustomer({ mobile });

    const customerValuePacks = (await ValuePackService.getPurchasedValuePacks(
      mobile,
    )) as PurchasedValuePackApiResponseType;
    const valuePack = customerValuePacks?.allVouchers.find((valuePack) => valuePack.id === body.entityId);

    if (!valuePack) {
      throw new UnProcessableException('Not eligible to rate this offer');
    }

    const customerReview = await CustomerReview.findOneBy({
      customerId: customer.id,
      entityName: body.entityName,
      entityId: body.entityId,
    });

    if (customerReview) {
      return CustomerReview.validateUpdate(customerReview.id, {
        rating: body.rating,
        comment: body.comment,
      });
    }

    return CustomerReview.validateCreate({
      customerId: customer.id,
      entityName: body.entityName,
      entityId: body.entityId,
      rating: body.rating,
      comment: body.comment,
    });
  }

  public async getCustomerReview(
    customerId: number,
    entityName: ReviewEntityNameEnum,
  ): Promise<CustomerReview[] | null> {
    return CustomerReview.query()
      .where(CustomerReview.queryColumn('customerId'), customerId)
      .andWhere(CustomerReview.queryColumn('entityName'), entityName);
  }

  public async getValuePackRatings(
    valuePacks: ValuePackType[],
    grouped: boolean,
  ): Promise<{ [key: string]: { rating: number; count: number } }> {
    const customerReviews = await CustomerReview.query()
      .pojo<{ entityId: string; rating: number; count: number }>()
      .count('*')
      .select([
        `${CustomerReview.queryColumn('entityId')} AS entityId`,
        Database.raw(`ROUND(AVG(${CustomerReview.queryColumn('rating')}), 1) as rating`),
      ])
      .where(CustomerReview.queryColumn('entityName'), ReviewEntityNameEnum.VALUE_PACK)
      .groupBy(CustomerReview.queryColumn('entityId'));

    const valuePackRatings: { [key: string]: { rating: number; count: number } } = {};

    const valuePackMapping = Utils.isProduction() ? ProdValuePackMapping : DevValuePackMapping;

    if (!grouped) {
      customerReviews.forEach((review) => {
        const baseRatingCount = valuePackMapping[review.entityId]?.baseRatingCount ?? DefaultValuePackRatingCount;
        const baseRating = (valuePackMapping[review.entityId]?.baseRating ?? DefaultValuePackRating) * baseRatingCount;
        const rating = Number(((baseRating + review.rating) / (baseRatingCount + review.count)).toFixed(1));
        valuePackRatings[review.entityId] = {
          count: review.count + baseRatingCount,
          rating: rating < DefaultValuePackRating ? DefaultValuePackRating : rating,
        };
      });
      return valuePackRatings;
    }

    customerReviews.forEach(
      (review) =>
        (valuePackRatings[review.entityId] = {
          rating: Number(review.rating),
          count: review.count,
        }),
    );

    const groupedRatings: { [key: string]: { rating: number; count: number } } = {};
    const groupedValuePacks = _.groupBy(
      _.filter(valuePacks, (valuePack) => !!valuePack.groupId),
      'groupId',
    );

    for (const [groupId, valuePacks] of Object.entries(groupedValuePacks)) {
      let count = 0;
      let rating = 0;

      valuePacks.forEach((valuePack) => {
        count += valuePackRatings[valuePack.id]?.count ?? 0;
        rating = Number(valuePackRatings[valuePack.id]?.rating)
          ? Number(rating) + Number(valuePackRatings[valuePack.id]?.rating)
          : Number(rating);
      });

      const baseRatingCount = valuePackMapping[valuePacks[0].id]?.baseRatingCount ?? DefaultValuePackRatingCount;
      const baseRating = (valuePackMapping[valuePacks[0].id]?.baseRating ?? DefaultValuePackRating) * baseRatingCount;
      rating = Number(((baseRating + rating) / (baseRatingCount + count)).toFixed(1));

      groupedRatings[groupId] = {
        count: count + baseRatingCount,
        rating: rating < DefaultValuePackRating ? DefaultValuePackRating : rating,
      };
    }
    return groupedRatings;
  }
}

export default new CustomerReviewService();
