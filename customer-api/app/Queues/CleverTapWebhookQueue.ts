import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import _ from 'lodash';
import { CleverTapWebhookEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import DynamicBanner from 'App/Models/DynamicBanner';
import Customer from 'App/Models/Customer';
import NotFoundException from 'App/Exceptions/NotFoundException';
import CleverTapWebhookLog from 'App/Models/CleverTapWebhookLog';
import Utils from 'App/Utils/Utils';
import SpecialOffer from 'App/Models/SpecialOffer';
import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';
import { SpecialOfferBenefitEnum, SpecialOfferTypeEnum } from 'Contracts/enums/SpecialOffer';
import { validator } from '@ioc:Adonis/Core/Validator';
import ComplimentaryOfferWebhookPayloadValidator from 'App/Validators/Requests/ComplimentaryOfferWebhookPayloadValidator';
import DynamicBannerWebhookPayloadValidator from 'App/Validators/Requests/DynamicBannerWebhookPayloadValidator';
import { BureauRatingDynamicBannerEnum } from 'Contracts/enums/Bureau';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';

type ComplimentaryOfferWebhookAttributeType = {
  offerDetailId: string;
  offerDetailType: string;
  offerDetailBenefit: string;
  offerDetailStartDate: string;
  offerDetailEndDate: string;
  offerDetailLimit: string;
  offerDetailValuePackOne: string;
  offerDetailValuePackTwo: string;
  offerDetailValuePackThree: string;
  offerDetailValuePackFour: string;
  offerDetailValuePackFive: string;
  offerDetailCampaignName: string;

  dynamicBannerType: string;
  dynamicBannerImage: string;
  dynamicBannerScreen: string;
  dynamicBannerTarget: string;
  dynamicBannerTargetUrl: string;
  dynamicBannerStartDate: string;
  dynamicBannerEndDate: string;
  dynamicBannerOrder: string;

  bannerType: string;
  bannerImage: string;
  bannerScreen: string;
  bannerStartDate: string;
  bannerEndDate: string;
  bannerOrder: string;
};

type ComplimentaryOfferParamsType = ComplimentaryOfferWebhookAttributeType & {
  code: string;
  process: boolean;
};

type DynamicBannerWebhookAttributeType = {
  type: string;
  image: string;
  order: string;
  screen: string;
  campaignName: string;
  target: string;
  endDate: string;
  startDate: string;
  targetUrl: string;
  height: number;
  width: number;
  bannerName: string;
  section?: DashboardSectionEnum;
};

type DynamicBannerParamsType = DynamicBannerWebhookAttributeType & {
  code: string;
  process: boolean;
};

export type CleverTapWebhookPayloadKeyValuesType =
  | DynamicBannerWebhookAttributeType
  | ComplimentaryOfferWebhookAttributeType;

type ClevertapProfileType = {
  phone: string;
  identity: string;
  objectId: string;
  keyValues: CleverTapWebhookPayloadKeyValuesType;
  allIdentities: string[];
};

export type ClevertapWebhookPayloadType = Partial<{
  profiles: ClevertapProfileType[];
  targetId: number;
  eventName: string;
  keyValues: CleverTapWebhookPayloadKeyValuesType;
  name: string;
  webhookData?: Partial<SpenseWebookEventAttributeType>;
  sbmVersion?: string;
}>;

type ProcessWebhookType = {
  cleverTapWebhookLog: CleverTapWebhookLog;
};

type CleverTapWebhookQueuePayloadType = { cleverTapWebhookLogId: number };

class CleverTapWebhookQueue extends BaseKafkaQueue<CleverTapWebhookQueuePayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ cleverTapWebhookLogId }: CleverTapWebhookQueuePayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.response?.data?.message || error.message || error;

    await CleverTapWebhookLog.validateUpdate(cleverTapWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
    });
  }

  public processCleverTapWebhookData(payload: ClevertapWebhookPayloadType): Partial<CleverTapWebhookLog> {
    const eventName = Utils.keyExists(payload, 'eventName');
    if (eventName === CleverTapWebhookEventEnum.BANNER_WEBHOOK) {
      const keyValues: DynamicBannerWebhookAttributeType = Utils.keyExists(payload, 'keyValues');
      const params: { [key: string]: DynamicBannerParamsType } = {};

      if (payload.profiles) {
        for (const profile of payload.profiles) {
          params[profile.identity] = {
            code: profile.identity,
            type: keyValues.type,
            screen: keyValues.screen,
            campaignName: keyValues.campaignName,
            section: keyValues.section,
            order: keyValues.order,
            image: keyValues.image,
            target: keyValues.target,
            targetUrl: keyValues.targetUrl,
            startDate: keyValues.startDate,
            endDate: keyValues.endDate,
            height: keyValues.height,
            width: keyValues.width,
            bannerName: keyValues.bannerName,
            process: false,
          };
        }
      } else {
        const identity = Utils.keyExists(payload, 'identity');
        params[identity] = {
          code: identity,
          type: keyValues.type,
          screen: keyValues.screen,
          campaignName: keyValues.campaignName,
          section: keyValues.section,
          order: keyValues.order,
          image: keyValues.image,
          target: keyValues.target,
          targetUrl: keyValues.targetUrl,
          startDate: keyValues.startDate,
          endDate: keyValues.endDate,
          height: keyValues.height,
          width: keyValues.width,
          bannerName: keyValues.bannerName,
          process: false,
        };
      }

      return {
        payload,
        eventName,
        params,
      };
    } else if (eventName === CleverTapWebhookEventEnum.COMPLIMENTARY_OFFER_WEBHOOK) {
      const keyValues: ComplimentaryOfferWebhookAttributeType = Utils.keyExists(payload, 'keyValues');
      const params: { [key: string]: ComplimentaryOfferParamsType } = {};

      if (payload.profiles) {
        for (const profile of payload.profiles) {
          params[profile.identity] = {
            ...keyValues,
            code: profile.identity,
            process: false,
          };
        }
      } else {
        const identity = Utils.keyExists(payload, 'identity');
        params[identity] = {
          ...keyValues,
          code: identity,
          process: false,
        };
      }

      return {
        payload,
        params,
        eventName,
      };
    } else {
      return { payload, eventName: 'DUMMY_EVENT' as CleverTapWebhookEventEnum, params: {} };
    }
  }

  public async send(options: ClevertapWebhookPayloadType): Promise<void> {
    const data = this.processCleverTapWebhookData(options);
    const cleverTapWebhookLog = await CleverTapWebhookLog.validateCreate({
      ...data,
      retryCount: 0,
      processed: false,
    });

    try {
      await this.add({ cleverTapWebhookLogId: cleverTapWebhookLog.id });
    } catch (error) {
      await this.storeError({ cleverTapWebhookLogId: cleverTapWebhookLog.id }, error);
    }
  }

  public async retry({ cleverTapWebhookLogId }: CleverTapWebhookQueuePayloadType): Promise<void> {
    try {
      await this.add({ cleverTapWebhookLogId });
    } catch (error) {
      await CleverTapWebhookLog.validateUpdate(cleverTapWebhookLogId, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
    }
  }

  public async process({ cleverTapWebhookLogId }: CleverTapWebhookQueuePayloadType): Promise<boolean> {
    const cleverTapWebhookLog = await CleverTapWebhookLog.find(cleverTapWebhookLogId);
    if (!cleverTapWebhookLog) {
      return false;
    }

    try {
      if (cleverTapWebhookLog.eventName === CleverTapWebhookEventEnum.BANNER_WEBHOOK) {
        await this.processDynamicBannerWebhookCallback({ cleverTapWebhookLog });
      }
      if (cleverTapWebhookLog.eventName === CleverTapWebhookEventEnum.COMPLIMENTARY_OFFER_WEBHOOK) {
        await this.processComplimentaryOfferWebhookCallback({ cleverTapWebhookLog });
      }
      return true;
    } catch (error) {
      const errorDetails = _.uniq([cleverTapWebhookLog.errorDetails, error.message].filter((x) => !!x)).join(', ');
      await this.storeError({ cleverTapWebhookLogId }, errorDetails);
      return false;
    }
  }

  public async processDynamicBannerWebhookCallback({ cleverTapWebhookLog }: ProcessWebhookType): Promise<void> {
    const paramsHashMap: { [key: string]: DynamicBannerParamsType } = cleverTapWebhookLog.params.code
      ? { [cleverTapWebhookLog.params.code]: { ...cleverTapWebhookLog.params } }
      : cleverTapWebhookLog.params;
    let errorDetails = '';
    let isError = false;

    for (const params of Object.values(paramsHashMap)) {
      const {
        code,
        screen,
        order,
        image,
        target,
        targetUrl,
        startDate,
        endDate,
        process,
        section,
        campaignName,
        type: clevertapType,
        height,
        width,
        bannerName,
      } = params;
      if (_.isUndefined(process) || !process) {
        try {
          await validator.validate(new DynamicBannerWebhookPayloadValidator(params));

          const customer = await Customer.query().where('code', code).first();
          if (!customer) {
            throw new NotFoundException(`Customer Not found`);
          }
          const type = (
            screen === CustomerScreenEnum.CUSTOMER_BUREAU_SCORE_SCREEN &&
            BureauRatingDynamicBannerEnum[String(customer?.meta?.bureauRating)]
              ? BureauRatingDynamicBannerEnum[String(customer?.meta?.bureauRating)]
              : clevertapType
          ) as OfferBannerTypeEnum;

          const formattedStartDate = Utils.formatDate(startDate);
          const formattedEndDate = Utils.formatDate(endDate);
          const existingDynamicBanner = await DynamicBanner.query()
            .where(DynamicBanner.queryColumn('customerId'), customer.id)
            .andWhere(DynamicBanner.queryColumn('type'), type)
            .andWhere(DynamicBanner.queryColumn('screen'), screen)
            .andWhere(DynamicBanner.queryColumn('order'), order)
            .andWhere(DynamicBanner.queryColumn('campaignName'), campaignName)
            .if(section, (ifQuery) => {
              ifQuery.andWhere(DynamicBanner.queryColumn('section'), section as string);
            })
            .first();
          const meta = Object.assign({}, existingDynamicBanner?.meta, {
            ...(height ? { height } : {}),
            ...(width ? { width } : {}),
            ...(bannerName ? { bannerName } : {}),
          });
          if (existingDynamicBanner) {
            await DynamicBanner.validateUpdate(existingDynamicBanner.id, {
              image: image,
              target: target,
              targetUrl: targetUrl,
              startDate: formattedStartDate,
              endDate: formattedEndDate,
              meta,
              isActive: true,
            });
          } else {
            await DynamicBanner.validateCreate({
              customerId: customer.id,
              image,
              type,
              screen,
              section,
              campaignName,
              target,
              targetUrl,
              startDate: formattedStartDate,
              endDate: formattedEndDate,
              order: Number(order),
              isActive: true,
              clearCache: true,
              meta,
            });
          }

          paramsHashMap[code] = {
            ...paramsHashMap[code],
            process: true,
          };
        } catch (error) {
          isError = true;
          errorDetails = [
            errorDetails,
            `${code}: ${error.messages ? Utils.collectionToString(error.messages) : error.message}`,
          ]
            .filter((x) => !!x)
            .join(', ');
        }
      }
    }
    if (isError) {
      Object.assign(cleverTapWebhookLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails,
        params: paramsHashMap,
      });
    } else {
      Object.assign(cleverTapWebhookLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
        params: paramsHashMap,
      });
    }
    await cleverTapWebhookLog.save();
  }

  public async processComplimentaryOfferWebhookCallback({ cleverTapWebhookLog }: ProcessWebhookType): Promise<void> {
    const webhookParams: { [key: string]: ComplimentaryOfferParamsType } = cleverTapWebhookLog.params.code
      ? { [cleverTapWebhookLog.params.code]: { ...cleverTapWebhookLog.params } }
      : cleverTapWebhookLog.params;
    let errorDetails = '';
    let isError = false;

    for (const params of Object.values(webhookParams)) {
      if (_.isUndefined(params.process) || !params.process) {
        try {
          await validator.validate(new ComplimentaryOfferWebhookPayloadValidator(params));

          const customer = await Customer.query().where('code', params.code).first();
          if (!customer) {
            throw new NotFoundException('Customer Not found');
          }
          const offerDetailStartDate = Utils.formatDate(params.offerDetailStartDate);
          const offerDetailEndDate = Utils.formatDate(params.offerDetailEndDate);

          if (offerDetailStartDate > offerDetailEndDate) {
            throw new Error('Offer date range is not valid');
          }

          const dynamicBannerStartDate = Utils.formatDate(params.dynamicBannerStartDate);
          const dynamicBannerEndDate = Utils.formatDate(params.dynamicBannerEndDate);
          const headerBannerStartDate = Utils.formatDate(params.bannerStartDate);
          const headerBannerEndDate = Utils.formatDate(params.bannerEndDate);

          const offerId = params.offerDetailId;
          let specialOffer = await SpecialOffer.query()
            .where(SpecialOffer.queryColumn('id'), _.toUpper(offerId))
            .andWhere(SpecialOffer.queryColumn('type'), params.offerDetailType)
            .first();

          if (!specialOffer) {
            specialOffer = await SpecialOffer.validateCreate({
              id: _.toUpper(params.offerDetailId),
              type: params.offerDetailType as SpecialOfferTypeEnum,
              benefit: params.offerDetailBenefit as SpecialOfferBenefitEnum,
              startDate: offerDetailStartDate,
              endDate: offerDetailEndDate,
              ...(Number(params.offerDetailLimit) ? { limit: Number(params.offerDetailLimit) } : {}),
              offerData: {
                valuePacks: this.getComplimentaryValuePackDataFromPayload(params),
              },
              count: 0,
            });
          } else {
            await SpecialOffer.validateUpdate(specialOffer.id, {
              startDate: offerDetailStartDate,
              endDate: offerDetailEndDate,
              benefit: params.offerDetailBenefit as SpecialOfferBenefitEnum,
              ...(Number(params.offerDetailLimit) ? { limit: Number(params.offerDetailLimit) } : {}),
              offerData: {
                valuePacks: this.getComplimentaryValuePackDataFromPayload(params),
              },
            });
          }

          const existingDynamicBanner = await DynamicBanner.query()
            .where(DynamicBanner.queryColumn('customerId'), customer.id)
            .andWhere(DynamicBanner.queryColumn('type'), params.dynamicBannerType)
            .andWhere(DynamicBanner.queryColumn('screen'), params.dynamicBannerScreen)
            .andWhere(DynamicBanner.queryColumn('order'), Number(params.dynamicBannerOrder))
            .andWhere(DynamicBanner.queryColumn('campaignName'), params.offerDetailCampaignName)
            .first();

          if (!existingDynamicBanner) {
            await DynamicBanner.validateCreate({
              customerId: customer.id,
              image: params.dynamicBannerImage,
              type: params.dynamicBannerType,
              screen: params.dynamicBannerScreen,
              campaignName: params.offerDetailCampaignName,
              target: params.dynamicBannerTarget,
              targetUrl: params.dynamicBannerTargetUrl,
              clearCache: false,
              meta: { specialOfferId: specialOffer.id },
              order: Number(params.dynamicBannerOrder),
              startDate: dynamicBannerStartDate,
              endDate: dynamicBannerEndDate,
            });
          } else {
            await DynamicBanner.validateUpdate(existingDynamicBanner.id, {
              image: params.dynamicBannerImage,
              type: params.dynamicBannerType,
              screen: params.dynamicBannerScreen,
              target: params.dynamicBannerTarget,
              targetUrl: params.dynamicBannerTargetUrl,
              clearCache: false,
              meta: { specialOfferId: specialOffer.id },
              order: Number(params.dynamicBannerOrder),
              startDate: dynamicBannerStartDate,
              endDate: dynamicBannerEndDate,
            });
          }

          const existingBanner = await DynamicBanner.query()
            .where(DynamicBanner.queryColumn('customerId'), customer.id)
            .andWhere(DynamicBanner.queryColumn('type'), params.bannerType)
            .andWhere(DynamicBanner.queryColumn('screen'), params.bannerScreen)
            .andWhere(DynamicBanner.queryColumn('order'), Number(params.bannerOrder))
            .andWhere(DynamicBanner.queryColumn('campaignName'), params.offerDetailCampaignName)
            .first();

          if (!existingBanner) {
            await DynamicBanner.validateCreate({
              customerId: customer.id,
              image: params.bannerImage,
              type: params.bannerType,
              screen: params.bannerScreen,
              campaignName: params.offerDetailCampaignName,
              clearCache: false,
              meta: {},
              order: Number(params.bannerOrder),
              startDate: headerBannerStartDate,
              endDate: headerBannerEndDate,
            });
          } else {
            await DynamicBanner.validateUpdate(existingBanner.id, {
              image: params.bannerImage,
              type: params.bannerType,
              screen: params.bannerScreen,
              clearCache: false,
              meta: {},
              order: Number(params.bannerOrder),
              startDate: headerBannerStartDate,
              endDate: headerBannerEndDate,
            });
          }

          if (specialOffer.isCompleted) {
            Object.assign(cleverTapWebhookLog, {
              processed: true,
              processedAt: DateTime.local(),
              error: false,
              remark: 'Complimentary Value Pack Offer is already completed',
            });
            await cleverTapWebhookLog.save();
            return;
          }
          const existingEligibleOffer = await CustomerEligibleOffer.query()
            .where(CustomerEligibleOffer.queryColumn('customerId'), customer.id)
            .andWhere(CustomerEligibleOffer.queryColumn('specialOfferId'), specialOffer.id)
            .first();

          if (!existingEligibleOffer) {
            await CustomerEligibleOffer.validateCreate({
              customerId: customer.id,
              specialOfferId: specialOffer.id,
              isAvailed: false,
              offerStatus: specialOffer.offerStatus,
            });

            const count = specialOffer.count ? specialOffer.count + 1 : 1;
            await SpecialOffer.validateUpdate(specialOffer.id, {
              count,
              isCompleted: specialOffer.limit <= count,
            });
          }

          webhookParams[params.code] = {
            ...webhookParams[params.code],
            process: true,
          };
        } catch (error) {
          isError = true;
          errorDetails = [
            errorDetails,
            `${params.code}: ${error.messages ? Utils.collectionToString(error.messages) : error.message}`,
          ]
            .filter((x) => !!x)
            .join(', ');
        }
      }
    }
    if (isError) {
      Object.assign(cleverTapWebhookLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails,
        params: webhookParams,
      });
    } else {
      Object.assign(cleverTapWebhookLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
        params: webhookParams,
      });
    }
    await cleverTapWebhookLog.save();
  }

  private getComplimentaryValuePackDataFromPayload(
    params: ComplimentaryOfferWebhookAttributeType,
  ): Array<{ id: string; order: number }> {
    const valuePacks = _.map(
      _.filter([
        params.offerDetailValuePackOne,
        params.offerDetailValuePackTwo,
        params.offerDetailValuePackThree,
        params.offerDetailValuePackFour,
        params.offerDetailValuePackFive,
      ]),
      (valuePackId, index) => ({ id: valuePackId, order: index + 1 }),
    );

    if (!valuePacks.length) {
      throw new Error('No value pack ids found in the offer');
    }

    return valuePacks as Array<{ id: string; order: number }>;
  }
}

export default new CleverTapWebhookQueue();
