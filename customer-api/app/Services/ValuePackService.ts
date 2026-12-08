import { ValidationException } from '@ioc:Adonis/Core/Validator';
import Event from '@ioc:Adonis/Core/Event';
import _ from 'lodash';
import { DateTime } from 'luxon';
import Mobile from 'App/Models/Mobile';
import PaymentGateway from './PaymentGateway';
import CustomerService, { InvoiceDetails } from './CustomerService';
import ThriweApiService from 'App/Libraries/Thriwe';
import { ThriweValuePackResponseType } from 'App/Libraries/Thriwe/contract/types';
import { ValuePackScreenEnum, ValuePackSortEnum } from 'Contracts/enums/ValuePack';
import {
  ValuePackNovioGuaranteeType,
  PurchasedValuePackApiResponseType,
  ValuePackFilterType,
  ValuePackListApiResponse,
  ValuePackPurchaseResponseType,
  ValuePackPurchaseStatusApiResponseType,
  ValuePackType,
  ValuePackGroupType,
  ValuePackGroupListType,
  ValuePackHeaderType,
  ValuePackGroupListTypeV2,
  ValuePackHeaderSubsectionType,
  ThriweStatusResponseDataType,
} from 'Contracts/types/ValuePack';
import {
  ValuePackStatusScreenMapping,
  DevValuePackMapping,
  ProdValuePackMapping,
  ValuePackCategoryMap,
  RecentlyPurchasedValuePackCountDays,
} from 'Contracts/constants/ValuePack';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';
import { ThriweErrorEnum, ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import CustomerThriweUserMapping from 'App/Models/CustomerThriweUserMapping';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Utils from 'App/Utils/Utils';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';
import { ValuePackCategoryEnum } from 'Contracts/enums/ValuePack';
import DocumentService from './DocumentService';
import Document from 'App/Models/Document';
import { FileTypeEnum } from 'Contracts/enums/Core';
import Customer from 'App/Models/Customer';
import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import ValuePackSection, { ValuePackSectionEnum } from 'App/Models/ValuePackSection';
import CustomerReviewService from './CustomerReviewService';
import FaqService from './FaqService';
import OfferBannerService from './OfferBannerService';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { ReviewEntityNameEnum } from 'App/Models/CustomerReview';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';

export type OrgCustomerValuePacksType = {
  id: string;
  packName: string;
  countOfBrands: number;
  brand: string;
  category: string;
  brandPackPrice: number;
  countOfActivePurchases: number;
  countOfInactivePurchases: number;
  countOfTotalPurchases: number;
  averageAge: number;
  averageScore: number;
};

class ValuePackService {
  private categoryRegex = /\bpacks?\b\s*/gi;

  public async getAllValuePacks(
    authUser: Mobile,
    { categories, sort, grouped }: { categories: string[]; sort: string; grouped: boolean },
  ): Promise<ValuePackListApiResponse> {
    const headerSection = await ValuePackSection.query()
      .where(ValuePackSection.queryColumn('sectionName'), ValuePackSectionEnum.HEADER)
      .first();

    const valuePackSection = await ValuePackSection.query()
      .where(ValuePackSection.queryColumn('sectionName'), ValuePackSectionEnum.VALUE_PACK_LIST)
      .first();

    const valuePackScrollSection = await ValuePackSection.query()
      .where(ValuePackSection.queryColumn('sectionName'), ValuePackSectionEnum.VALUE_PACK_SCROLL_LIST)
      .first();

    if (
      (_.isUndefined(valuePackSection?.isActive) && _.isUndefined(valuePackScrollSection?.isActive)) ||
      (!valuePackSection?.isActive && !valuePackScrollSection?.isActive)
    ) {
      return {
        header: headerSection?.meta?.subsections as ValuePackHeaderType,
        valuePackList: {
          canDisplay: false,
          data: [],
        },
        valuePackScrollList: {
          canDisplay: false,
          data: [],
        },
      };
    }

    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);

    const customerPurchasedValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customer.id)
      .andWhere(CustomerValuePack.queryColumn('isDeleted'), false)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    const customerTimeline = await CustomerTimeline.query()
      .whereIn(CustomerTimeline.queryColumn('status'), [
        TimelineStatusEnum.VALUE_PACK_PURCHASED,
        TimelineStatusEnum.VALUE_PACK_PURCHASED_LIST,
      ])
      .orderBy(CustomerTimeline.queryColumn('createdAt'), 'desc')
      .first();

    const valuePacks = thriweBenefitGroups.map((benefitGroup) => this.processValuePack(benefitGroup));

    let valuePackList: { [key: string]: ValuePackType[] };

    if (grouped) {
      valuePackList = _.groupBy(
        _.orderBy(
          _.filter(valuePacks, (valuePack) => !!valuePack.groupId),
          'variant',
          'asc',
        ),
        'groupId',
      );
    } else {
      valuePackList = _.groupBy(
        _.orderBy(
          _.filter(valuePacks, (valuePack) => !!valuePack.groupId),
          'variant',
          'asc',
        ),
        'id',
      );
    }

    const ratings = await CustomerReviewService.getValuePackRatings(valuePacks, grouped);

    let valuePackListData: ValuePackGroupListTypeV2[] = [];
    let valuePackScrollListData: ValuePackGroupListTypeV2[] = [];

    const customerValuePackTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('customerId'), customer.id)
      .andWhere(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.PENDING)
      .orderBy(PaymentTransaction.queryColumn('createdAt'), 'desc');

    for (const [key, groupedValuePack] of Object.entries(valuePackList)) {
      let filteredValuePacks = _.filter(groupedValuePack, (valuePack) => {
        const alreadyPurchasedValuePack = customerPurchasedValuePacks.find(
          (purchasedValuePack) =>
            purchasedValuePack.customerId === customer.id &&
            purchasedValuePack.valuePackId === valuePack.id &&
            purchasedValuePack.transactionStatus === PaymentTransactionStatusEnum.SUCCESS,
        );

        let isTransactionInProgress = false;
        if (customerPurchasedValuePacks && customerPurchasedValuePacks.length) {
          isTransactionInProgress = !!customerPurchasedValuePacks.find(
            (purchasedValuePack) =>
              purchasedValuePack.valuePackId === valuePack.id &&
              purchasedValuePack.transactionStatus === PaymentTransactionStatusEnum.PENDING,
          );
        }
        if (!isTransactionInProgress) {
          isTransactionInProgress = !!customerValuePackTransaction.find(
            (transaction) => transaction.valuePackId === valuePack.id,
          );
        }

        return !alreadyPurchasedValuePack && !isTransactionInProgress;
      });

      const {
        id,
        name,
        displayName,
        category,
        tag,
        header,
        benefitWorthCurrency,
        valuePackOffers,
        action,
        displayImageWeb,
        novioGuarantee,
        buyForAmount,
        order,
        scrollOrder,
      } = groupedValuePack[0];
      const data = {
        id,
        priceId: filteredValuePacks[filteredValuePacks.length - 1]?.id,
        groupId: key,
        name,
        displayName,
        category,
        tag,
        header,
        benefitWorthCurrency,
        valuePackOffers,
        action,
        displayImageWeb,
        novioGuarantee,
        buyForAmount,
        order,
        scrollOrder,
        discountPercentage: groupedValuePack[groupedValuePack.length - 1].discountPercentage,
        benefitWorth: groupedValuePack[groupedValuePack.length - 1].benefitWorth,
        customerRatings: ratings[key],
      };

      if (filteredValuePacks.length && filteredValuePacks[0].isScrollActive) {
        valuePackScrollListData.push(data);
      }

      filteredValuePacks = _.filter(
        filteredValuePacks,
        (valuePack) =>
          !categories?.length ||
          categories.some((category) =>
            valuePack.category
              .split(',')
              .map((category) => category.replace(this.categoryRegex, '').trim().toLowerCase())
              .includes(category.toLowerCase()),
          ),
      );

      if (filteredValuePacks.length) {
        valuePackListData.push(data);
      }
    }

    valuePackListData = valuePackListData.sort((a, b) => a.order - b.order);
    switch (sort) {
      case ValuePackSortEnum.RATING:
        valuePackListData = valuePackListData.sort(
          (a, b) => (b.customerRatings?.rating ?? 0) - (a.customerRatings?.rating ?? 0),
        );
        break;
      case ValuePackSortEnum.COST_LOW_TO_HIGH:
        valuePackListData = valuePackListData.sort((a, b) => a.buyForAmount - b.buyForAmount);
        break;
      case ValuePackSortEnum.COST_HIGH_TO_LOW:
        valuePackListData = valuePackListData.sort((a, b) => b.buyForAmount - a.buyForAmount);
        break;
    }

    valuePackScrollListData = valuePackScrollListData.sort((a, b) => a.scrollOrder - b.scrollOrder);

    await this.createCustomerTimeline({ customerId: customer.id, status: TimelineStatusEnum.VALUE_PACKS_FETCHED });

    let filters = await this.valuePackFilters(authUser);
    if (categories?.length) {
      filters = {
        ...filters,
        data: filters?.data
          ?.filter((el) => el.category === categories[0])
          .concat(filters?.data?.filter((el) => el.category !== categories[0])),
      };
    }

    const { promotions } = await OfferBannerService.getBanners(authUser, CustomerScreenEnum.VOUCHERS_SCREEN);

    const canDisplayImageFilters = categories?.length ? false : filters?.canDisplayImageFilters;

    let imageFiltersPosition = filters.imageFiltersPosition ?? 5;
    let bannerPosition = promotions?.length ? (promotions[0]?.meta?.bannerPosition as number) : 5;

    imageFiltersPosition =
      valuePackListData.length >= imageFiltersPosition ? imageFiltersPosition : valuePackListData.length;
    bannerPosition = valuePackListData.length >= bannerPosition ? bannerPosition : valuePackListData.length;

    if (canDisplayImageFilters && promotions?.length) {
      if (imageFiltersPosition > bannerPosition) {
        imageFiltersPosition = imageFiltersPosition + 2;
        bannerPosition = bannerPosition + 1;
      } else {
        imageFiltersPosition = imageFiltersPosition + 1;
        bannerPosition = bannerPosition + 2;
      }
    } else if (canDisplayImageFilters) {
      imageFiltersPosition = imageFiltersPosition + 1;
    } else if (promotions?.length) {
      bannerPosition = bannerPosition + 1;
    }

    let subsections = (headerSection?.meta?.subsections as ValuePackHeaderSubsectionType) ?? [];
    subsections = subsections.map((section) => {
      if (section.code === 'myVouchers' && section.canDisplay) {
        if (!customerPurchasedValuePacks.length) {
          section.canDisplay = false;
        } else {
          section.meta = {
            showRedDot: customerTimeline?.status === TimelineStatusEnum.VALUE_PACK_PURCHASED ? true : false,
          };
        }
      }
      return section;
    });

    return {
      header: {
        ...headerSection?.meta,
        subsections,
        filters,
      } as ValuePackHeaderType,
      valuePackList: {
        canDisplay: valuePackSection?.isActive ?? false,
        heading: valuePackSection?.meta?.heading
          ? (valuePackSection.meta.heading as string).replace(
              '{{ valuePackCount }}',
              valuePackListData.length.toString(),
            )
          : '',
        data: valuePackListData,
      },
      valuePackScrollList: {
        canDisplay: valuePackScrollSection?.isActive ?? false,
        heading: (valuePackScrollSection?.meta?.heading as string) ?? '',
        data: valuePackScrollListData,
      },
      filters: canDisplayImageFilters
        ? {
            ...filters,
            canDisplayImageFilters,
            imageFiltersPosition,
          }
        : {
            ...filters,
            data: [],
          },
      promotionalBanners: promotions?.length
        ? {
            canDisplay: true,
            heading: (promotions[0]?.meta?.heading ?? '') as string,
            background: (promotions[0]?.meta?.background ?? '') as string,
            bannerPosition,
            data: promotions,
          }
        : { canDisplay: false },
    };
  }

  public async getValuePacksByIds({
    customerId,
    valuePackIds,
    grouped,
  }: {
    customerId?: number;
    valuePackIds: string[];
    grouped: boolean;
  }): Promise<ValuePackGroupListTypeV2[]> {
    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customerId);
    const valuePacks = thriweBenefitGroups.map((benefitGroup) => this.processValuePack(benefitGroup));

    let valuePackList: { [key: string]: ValuePackType[] };

    if (grouped) {
      valuePackList = _.groupBy(
        _.orderBy(
          _.filter(valuePacks, (valuePack) => !!valuePack.groupId && valuePackIds.includes(valuePack.groupId)),
          'variant',
          'asc',
        ),
        'groupId',
      );
    } else {
      valuePackList = _.groupBy(
        _.orderBy(
          _.filter(valuePacks, (valuePack) => !!valuePack.groupId && valuePackIds.includes(valuePack.id)),
          'variant',
          'asc',
        ),
        'id',
      );
    }

    const ratings = await CustomerReviewService.getValuePackRatings(valuePacks, grouped);

    const valuePackListData: ValuePackGroupListTypeV2[] = [];
    for (const [key, groupedValuePack] of Object.entries(valuePackList)) {
      const {
        id,
        name,
        displayName,
        category,
        tag,
        header,
        benefitWorthCurrency,
        valuePackOffers,
        action,
        displayImageWeb,
        novioGuarantee,
        buyForAmount,
        order,
        scrollOrder,
      } = groupedValuePack[0];
      const data = {
        id,
        groupId: key,
        name,
        displayName,
        category,
        tag,
        header,
        benefitWorthCurrency,
        valuePackOffers,
        action,
        displayImageWeb,
        novioGuarantee,
        buyForAmount,
        order,
        scrollOrder,
        discountPercentage: groupedValuePack[groupedValuePack.length - 1].discountPercentage,
        benefitWorth: groupedValuePack[groupedValuePack.length - 1].benefitWorth,
        customerRatings: ratings[key],
      };
      valuePackListData.push(data);
    }

    return valuePackListData;
  }

  public async purchaseValuePack(
    authUser: Mobile,
    {
      valuePackId,
      isTermsAccepted,
      isComplementary,
    }: { valuePackId: string; isTermsAccepted: boolean; isComplementary?: boolean },
  ): Promise<ValuePackPurchaseResponseType> {
    if (!isTermsAccepted) {
      throw new ValidationException(false, { isTermsAccepted: ['Please accept Terms and Conditions.'] });
    }
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
    const valuePacks: ValuePackType[] = thriweBenefitGroups.map((benefitGroup) => this.processValuePack(benefitGroup));
    const selectedValuePack = valuePacks.length
      ? _.find(valuePacks, (valueGroup) => valueGroup.id === valuePackId)
      : null;

    if (!selectedValuePack) {
      throw new UnProcessableException('Value pack not found');
    }

    const isComplementaryValuePack = isComplementary ? isComplementary : !selectedValuePack.buyForAmount;

    const alreadyPurchased = await CustomerValuePack.query()
      .where({
        customerId: customer.id,
        valuePackId: valuePackId,
        transactionStatus: PaymentTransactionStatusEnum.SUCCESS,
      })

      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc')
      .first();

    if (alreadyPurchased) {
      const now = DateTime.local().toMillis();
      if (
        alreadyPurchased.transactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
        alreadyPurchased.expiryDate &&
        new Date(alreadyPurchased.expiryDate as unknown as string).valueOf() > now
      ) {
        const dashboardUrl = alreadyPurchased.meta.dashboardUrl;
        if (!dashboardUrl) {
          throw new UnProcessableException('Value pack dashboard url not found');
        }
        return {
          valuePackId,
          initiateTransaction: false,
          initiateTransactionData: null,
          valuePackDashboardUrl: dashboardUrl as string,
          action: { screen: ValuePackScreenEnum.VALUE_PACK_WEBVIEW_DASHBOARD_SCREEN },
        };
      } else {
        const paymentInitiateResult = await PaymentGateway.initiateTransaction({
          customer,
          productType: AirpayTransactionProductTypeEnum.VALUE_PACK,
          valuePack: selectedValuePack,
        });

        await this.createCustomerTimeline({
          customerId: customer.id,
          status: TimelineStatusEnum.VALUE_PACK_TRANSACTION_INITIATED,
          valuePackId: selectedValuePack.id,
        });

        return {
          valuePackId,
          initiateTransaction: true,
          ...paymentInitiateResult,
          valuePackDashboardUrl: null,
          action: { screen: ValuePackScreenEnum.VALUE_PACK_PAYMENT_GATEWAY_SCREEN },
        };
      }
    } else {
      if (isComplementaryValuePack) {
        const customerValuePack = await CustomerValuePack.validateCreate({
          customerId: customer.id,
          valuePackId: selectedValuePack.id,
          valuePack: selectedValuePack,
          transactionStatus: PaymentTransactionStatusEnum.SUCCESS,
          price: selectedValuePack.buyForAmount,
          meta: {
            termsAcceptanceDate: DateTime.local().toUTC().toSQL() as unknown as DateTime,
            isComplementary,
          },
          isTermsAccepted,
          retryCount: 0,
        });

        const { dashboardUrl, expiryDate } = await this.generateValuePackDashboardUrlAndExpiry(
          customer.id,
          selectedValuePack.id,
          customerValuePack.id,
        );

        const meta = Object.assign({}, customerValuePack.meta, {
          dashboardUrl,
        });

        await CustomerValuePack.updateOneBy(
          { id: customerValuePack.id },
          {
            startDate: DateTime.local(),
            expiryDate: DateTime.fromISO(expiryDate),
            meta,
          },
        );

        await this.generateValuePackInvoice(customer.id, {
          valuePackId: customerValuePack.valuePackId,
          isComplementary: isComplementaryValuePack,
        });

        await this.createCustomerTimeline({
          customerId: customer.id,
          status: TimelineStatusEnum.VALUE_PACK_PURCHASED,
          valuePackId,
        });

        Event.emit('clevertap:value_pack_payment_status', {
          customerValuePackId: customerValuePack.id,
          customerId: customer.id,
        });

        Event.emit('singular:value_pack_payment_status', {
          customerValuePackId: customerValuePack.id,
          customerId: customer.id,
        });

        Event.emit('clevertap:value_pack_assigned_status_pg', {
          customerValuePackId: customerValuePack.id,
          customerId: customer.id,
        });

        return {
          valuePackId,
          initiateTransaction: false,
          initiateTransactionData: null,
          valuePackDashboardUrl: dashboardUrl,
          action: { screen: ValuePackScreenEnum.VALUE_PACK_WEBVIEW_DASHBOARD_SCREEN },
        };
      } else {
        const paymentInitiateResult = await PaymentGateway.initiateTransaction({
          customer,
          productType: AirpayTransactionProductTypeEnum.VALUE_PACK,
          valuePack: selectedValuePack,
        });

        await this.createCustomerTimeline({
          customerId: customer.id,
          status: TimelineStatusEnum.VALUE_PACK_TRANSACTION_INITIATED,
          valuePackId: selectedValuePack.id,
        });

        const orderId = PaymentGateway.getOrderId(paymentInitiateResult);

        Event.emit('clevertap:value_pack_payment_status', {
          customerId: customer.id,
          orderId,
        });

        Event.emit('singular:value_pack_payment_status', {
          customerId: customer.id,
          orderId,
        });

        return {
          valuePackId,
          initiateTransaction: true,
          ...paymentInitiateResult,
          valuePackDashboardUrl: null,
          action: { screen: ValuePackScreenEnum.VALUE_PACK_PAYMENT_GATEWAY_SCREEN },
        };
      }
    }
  }

  public async getValuePackTransactionStatus(
    authUser: Mobile,
    { orderId }: { orderId: string },
  ): Promise<ValuePackPurchaseStatusApiResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const paymentTransaction = await PaymentTransaction.query().where({ orderId, customerId: customer.id }).first();

    if (!paymentTransaction) {
      throw new UnProcessableException('No transaction is in progress');
    }

    if (!paymentTransaction.meta?.redirectedDate) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        redirectedDate: DateTime.now(),
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          meta: paymentTransactionMeta,
        },
      );
    }

    const customerValuePack = await CustomerValuePack.query().where({ customerId: customer.id, orderId }).first();

    const transactionFailedStatus = [
      PaymentTransactionStatusEnum.BOUNCED,
      PaymentTransactionStatusEnum.CANCEL,
      PaymentTransactionStatusEnum.DROPPED,
      PaymentTransactionStatusEnum.FAILED,
      PaymentTransactionStatusEnum.INCOMPLETE,
      PaymentTransactionStatusEnum.NO_RECORDS,
      PaymentTransactionStatusEnum.OTHER,
      PaymentTransactionStatusEnum.REFUND,
    ];

    if (!customerValuePack) {
      await paymentTransaction.refresh();

      const diffInSeconds = DateTime.now().diff(
        DateTime.fromJSDate(new Date(paymentTransaction.meta?.redirectedDate?.toString() as string)),
        'seconds',
      ).seconds;

      const transactionStatus =
        paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.SUCCESS
          ? PaymentTransactionStatusEnum.SUCCESS
          : (paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.PENDING && diffInSeconds >= 45) ||
            paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.CANCELLED
          ? PaymentTransactionStatusEnum.CANCELLED
          : paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.PENDING
          ? PaymentTransactionStatusEnum.PENDING
          : PaymentTransactionStatusEnum.FAILED;

      return {
        valuePackId: paymentTransaction.valuePackId ?? null,
        status: paymentTransaction.transactionStatus,
        amount: Number(paymentTransaction.amount ?? paymentTransaction?.meta?.valuePack?.buyForAmount ?? 0),
        valuePackDashboardUrl: null,
        transactionId: String(paymentTransaction.id),
        novioGuarantee: null,
        screen: ValuePackStatusScreenMapping[transactionStatus] as ValuePackScreenEnum,
      };
    }

    const transactionStatus = transactionFailedStatus.includes(paymentTransaction.transactionStatus)
      ? PaymentTransactionStatusEnum.FAILED
      : paymentTransaction.transactionStatus;

    return {
      valuePackId: customerValuePack.valuePackId ?? null,
      status: customerValuePack.transactionStatus,
      amount: Number(customerValuePack.valuePack?.buyForAmount ?? 0),
      valuePackDashboardUrl: (customerValuePack?.meta?.dashboardUrl as string) ?? null,
      transactionId: String(customerValuePack.transactionId),
      novioGuarantee: this.getNovioGuarantee(),
      screen: ValuePackStatusScreenMapping[transactionStatus] as ValuePackScreenEnum,
    };
  }

  private processValuePack(benefitGroup: ThriweValuePackResponseType): ValuePackType {
    const buyForAmount = Utils.isProduction()
      ? ProdValuePackMapping[benefitGroup.objectId]?.price ?? benefitGroup.benefitGroupCost * 1.5
      : DevValuePackMapping[benefitGroup.objectId]?.price ?? benefitGroup.benefitGroupCost * 1.5;

    const order = Utils.isProduction()
      ? ProdValuePackMapping[benefitGroup.objectId]?.order ?? Infinity
      : DevValuePackMapping[benefitGroup.objectId]?.order ?? Infinity;

    const scrollOrder = Utils.isProduction()
      ? ProdValuePackMapping[benefitGroup.objectId]?.scrollOrder ?? Infinity
      : DevValuePackMapping[benefitGroup.objectId]?.scrollOrder ?? Infinity;

    const isScrollActive = Utils.isProduction()
      ? ProdValuePackMapping[benefitGroup.objectId]?.isScrollActive ?? false
      : DevValuePackMapping[benefitGroup.objectId]?.isScrollActive ?? false;

    const discountPercentage =
      buyForAmount && benefitGroup.benefitWorth ? 100 - (buyForAmount / benefitGroup.benefitWorth) * 100 : 0;

    const roundedDiscountPercentage =
      discountPercentage % 5 >= 4 ? Math.floor(discountPercentage / 5) * 5 + 5 : Math.floor(discountPercentage / 5) * 5;

    return {
      id: benefitGroup.objectId,
      name: benefitGroup.name,
      displayName: benefitGroup.displayName,
      thriweName: benefitGroup.thriweName,
      category: benefitGroup.groupCategory,
      tag: '',
      benefitWorth: benefitGroup.benefitWorth,
      buyForAmount: Math.trunc(buyForAmount),
      order,
      scrollOrder,
      isScrollActive,
      discountPercentage: roundedDiscountPercentage,
      header: 'Offer Detail',
      variant: benefitGroup.variant,
      validityType: benefitGroup.validityType,
      groupId: benefitGroup.groupId,
      benefitWorthCurrency: benefitGroup.benefitWorthCurrency,
      displayImageWeb: _.get(benefitGroup, 'benefitGroupConfig.results[0].images.displayImageWeb', ''),
      novioGuarantee: this.getNovioGuarantee(),
      action: {
        screen: ValuePackScreenEnum.VALUE_PACK_DETAILS_SCREEN,
        valuePackDashboardUrl: null,
        showPurchaseButton: true,
      },
      valuePackOffers: benefitGroup.benefitGroupConfig?.count
        ? _.map(benefitGroup.benefitGroupConfig.results, (benefitGroupConfigDetail) => ({
            name: `${benefitGroupConfigDetail.partner.name}: ${benefitGroupConfigDetail.shortDescription}`,
            logo: benefitGroupConfigDetail.images.logo,
            offerText: Utils.removeAnyHtmlTag(benefitGroupConfigDetail.longDescription),
            benefitOffered: Utils.removeAnyHtmlTag(benefitGroupConfigDetail.benefitOffered),
            offerWorth: benefitGroupConfigDetail.prices.customSellingPrice,
            brand: benefitGroupConfigDetail.partner.name,
            termsAndConditions: benefitGroupConfigDetail.termsAndCondition,
            redemptionProcess: benefitGroupConfigDetail.redemptionProcess,
          }))
        : [],
    };
  }

  public async valuePackFilters(authUser: Mobile): Promise<ValuePackFilterType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const filterSection = await ValuePackSection.query()
      .where(ValuePackSection.queryColumn('sectionName'), ValuePackSectionEnum.IMAGE_FILTER)
      .first();

    if (_.isUndefined(filterSection?.isActive) || !filterSection?.isActive) {
      return {
        canDisplayFilters: false,
        canDisplayImageFilters: false,
      };
    }

    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
    const valuePackGroups = thriweBenefitGroups.map((benefitGroup) => this.processValuePack(benefitGroup));

    const categories = this.filteredCategories(valuePackGroups).map((category) =>
      category.replace(this.categoryRegex, '').trim(),
    );

    const data = categories
      .filter((category) => ValuePackCategoryMap[category.toLowerCase() as ValuePackCategoryEnum].isActive)
      .map((category) => {
        return {
          category,
          image: ValuePackCategoryMap[category.toLowerCase() as ValuePackCategoryEnum]?.image ?? '',
          tag: ValuePackCategoryMap[category.toLowerCase() as ValuePackCategoryEnum]?.tag,
        };
      });

    const canDisplayImageFilters = (filterSection?.meta?.canDisplayImageFilters as boolean) ?? false;

    return {
      canDisplayFilters: true,
      data,
      canDisplayImageFilters,
      imageFiltersPosition: canDisplayImageFilters ? (filterSection?.meta?.imageFiltersPosition as number) : undefined,
      imageFiltersHeading: (filterSection?.meta?.heading as string).replace(
        '{{ name }}',
        _.startCase(_.lowerCase(customer.firstName ?? '')),
      ),
    };
  }

  public async getValuePackDetails(
    authUser: Mobile,
    { valuePackId, groupId }: { valuePackId?: string; groupId?: string },
  ): Promise<ValuePackGroupType | null> {
    if (valuePackId && groupId) {
      throw new UnProcessableException('Either pass value pack ID or group ID');
    }

    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
    const filteredValuePacks = _.filter(thriweBenefitGroups, (valuePack) => {
      if (groupId) {
        return valuePack.groupId === groupId;
      } else {
        return valuePack.objectId === valuePackId;
      }
    });

    const processedValuePacks = _.orderBy(
      filteredValuePacks.map((valuePack) => this.processValuePack(valuePack)),
      'variant',
      'asc',
    );

    if (processedValuePacks.length === 3) {
      [processedValuePacks[1], processedValuePacks[2]] = [processedValuePacks[2], processedValuePacks[1]];
    }

    const ratings = await CustomerReviewService.getValuePackRatings(processedValuePacks, !!groupId);
    const purchasedCount = await this.getPurchasedValuePacksCount(processedValuePacks.map((valuePack) => valuePack.id));

    const customerPurchasedValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customer.id)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    const customerValuePackTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('customerId'), customer.id)
      .andWhere(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.PENDING)
      .orderBy(PaymentTransaction.queryColumn('createdAt'), 'desc');

    const valuePacks = processedValuePacks.map((valuePack) => {
      const { id, variant, validityType, benefitWorth, buyForAmount, discountPercentage, valuePackOffers } = valuePack;

      const alreadyPurchasedValuePack = customerPurchasedValuePacks.find(
        (purchasedValuePack) =>
          purchasedValuePack.valuePackId === id &&
          purchasedValuePack.transactionStatus === PaymentTransactionStatusEnum.SUCCESS,
      );

      let isTransactionInProgress = false;
      if (customerPurchasedValuePacks && customerPurchasedValuePacks.length) {
        isTransactionInProgress = !!customerPurchasedValuePacks.find(
          (purchasedValuePack) =>
            purchasedValuePack.valuePackId === id &&
            purchasedValuePack.transactionStatus === PaymentTransactionStatusEnum.PENDING,
        );
      }
      if (!isTransactionInProgress) {
        isTransactionInProgress = !!customerValuePackTransaction.find((transaction) => transaction.valuePackId === id);
      }

      return {
        id,
        variant,
        validityType,
        benefitWorth,
        buyForAmount,
        discountPercentage,
        valuePackOffers,
        isPurchased: !!alreadyPurchasedValuePack,
        isTransactionInProgress: !!isTransactionInProgress,
      };
    });

    await this.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.VALUE_PACK_DETAILS,
      groupId,
    });

    return {
      ...(_.omit(processedValuePacks[0], [
        'id',
        'benefitWorth',
        'buyForAmount',
        'discountPercentage',
        'valuePackOffers',
      ]) as ValuePackType),
      valuePacks,
      customerRatings: ratings[groupId || (valuePackId as string)],
      purchasedCount,
    };
  }

  public async getValuePackFaqs(
    authUser: Mobile,
    { groupId, valuePackId }: { groupId: string; valuePackId: string },
  ): Promise<{ question: string; answer: string }[]> {
    if (valuePackId && groupId) {
      throw new UnProcessableException('Either pass value pack ID or group ID');
    }

    let valuePackIds = valuePackId ? [valuePackId] : [];

    if (groupId) {
      const customer = await CustomerService.getCustomer({ mobile: authUser });
      const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
      valuePackIds = _.filter(thriweBenefitGroups, (valuePack) => valuePack.groupId === groupId).map(
        (valuePack) => valuePack.objectId,
      );
    }

    return FaqService.getValuePackFaqs(valuePackIds);
  }

  private async getPurchasedValuePacksCount(valuePackIds: string[]): Promise<number> {
    const valuePacks = await CustomerValuePack.query()
      .pojo<{ count: number }>()
      .count('*')
      .whereIn(CustomerValuePack.queryColumn('valuePackId'), valuePackIds)
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .andWhere(CustomerValuePack.queryColumn('isDeleted'), false)
      .andWhereRaw(
        `${CustomerValuePack.queryColumn(
          'createdAt',
        )} BETWEEN NOW() - Interval '${RecentlyPurchasedValuePackCountDays} days' AND NOW()`,
      )
      .first();

    let baseCount = 0;
    const defaultCountObj = Utils.isProduction() ? ProdValuePackMapping : DevValuePackMapping;

    for (const [valuePackId, { basePurchasedCount }] of Object.entries(defaultCountObj)) {
      if (valuePackIds.includes(valuePackId)) {
        baseCount += basePurchasedCount;
      }
    }

    return (valuePacks?.count ?? 0) + baseCount;
  }

  public async generateValuePackDashboardUrlAndExpiry(
    customerId: number,
    benefitGroupId: string,
    customerValuePackId: number,
    wasCustomerValuePackDeleted = false,
  ): Promise<{ dashboardUrl: string; expiryDate: string }> {
    let thriweCredilioUser: { userId: string; customerId: string };

    const customerThriweUserMapping = await CustomerThriweUserMapping.query()
      .where(CustomerThriweUserMapping.queryColumn('customerId'), customerId)
      .orderBy('createdAt', 'desc')
      .first();

    if (!customerThriweUserMapping) {
      const userRegistrationStepResponse = await ThriweRequestResponseLog.query()
        .where({ customerId, step: ThriweStepEnum.USER_REGISTRATION })
        .andWhereRaw(`${ThriweRequestResponseLog.queryColumn('response')} ->> 'status' = 'success'`)
        .orderBy('createdAt', 'desc')
        .first();
      if (
        userRegistrationStepResponse &&
        (DateTime.now()
          .diff(userRegistrationStepResponse?.createdAt)
          .toObject().months ?? 0) < 6
      ) {
        thriweCredilioUser = userRegistrationStepResponse.response.user;
      } else {
        const userRegistrationResponse = await ThriweApiService.userRegistration(customerId, customerValuePackId);
        if (!userRegistrationResponse || !userRegistrationResponse?.user?.customerId) {
          throw new UnProcessableException(ThriweErrorEnum.VALUE_PACK_NOT_FOUND);
        }
        await CustomerThriweUserMapping.validateCreate({ userId: userRegistrationResponse.user.userId, customerId });
        thriweCredilioUser = userRegistrationResponse.user;
      }
    } else {
      if ((DateTime.now().diff(customerThriweUserMapping.createdAt).toObject().months ?? 0) < 6) {
        thriweCredilioUser = {
          userId: customerThriweUserMapping.userId,
          customerId: String(customerThriweUserMapping.customerId),
        };
      } else {
        const userRegistrationResponse = await ThriweApiService.userRegistration(customerId, customerValuePackId);
        if (!userRegistrationResponse || !userRegistrationResponse?.user?.customerId) {
          throw new UnProcessableException(ThriweErrorEnum.VALUE_PACK_NOT_FOUND);
        }
        await CustomerThriweUserMapping.validateCreate({ userId: userRegistrationResponse.user.userId, customerId });

        thriweCredilioUser = userRegistrationResponse.user;
      }
    }

    const benefitGroupMappingStepResponse = await ThriweRequestResponseLog.query()
      .where({ customerId, step: ThriweStepEnum.BENEFIT_GROUP_USER_MAPPING })
      .andWhereRaw(`${ThriweRequestResponseLog.queryColumn('request')} ->> 'benefitGroupId' = '${benefitGroupId}'`)
      .andWhereRaw(`${ThriweRequestResponseLog.queryColumn('request')} ->> 'userId' = '${thriweCredilioUser.userId}'`)
      .andWhereRaw(`${ThriweRequestResponseLog.queryColumn('response')} ->> 'status' = 'Success'`)
      .orderBy('createdAt', 'desc')
      .first();

    if (!benefitGroupMappingStepResponse || wasCustomerValuePackDeleted) {
      await ThriweApiService.benefitGroupUserMapping(customerId, {
        thriweUserId: thriweCredilioUser.userId,
        benefitGroupId,
        customerValuePackId,
      });
    }

    const userMembershipStepResponse = await ThriweRequestResponseLog.query()
      .where({ customerId, step: ThriweStepEnum.USER_MEMBERSHIP_DETAILS })
      .andWhereRaw(`${ThriweRequestResponseLog.queryColumn('request')} ->> 'userId' = '${thriweCredilioUser.userId}'`)
      .andWhereNull(ThriweRequestResponseLog.queryColumn('errorDetails'))
      .orderBy('createdAt', 'desc')
      .first();

    if (!userMembershipStepResponse || wasCustomerValuePackDeleted) {
      await ThriweApiService.getUserMembershipDetails(customerId, thriweCredilioUser.userId, customerValuePackId);
    }

    const membershipDetails = await ThriweApiService.getUserMembershipDetails(
      customerId,
      thriweCredilioUser.userId,
      customerValuePackId,
    );
    if (!membershipDetails || !membershipDetails?.results?.length) {
      throw new UnProcessableException(ThriweErrorEnum.MEMBERSHIP_NOT_FOUND);
    }

    const membership = membershipDetails.results.find((valuePack) => valuePack.benefitGroupId === benefitGroupId);
    if (!membership) {
      throw new UnProcessableException(ThriweErrorEnum.MEMBERSHIP_NOT_FOUND);
    }

    const token = await ThriweApiService.generateJWTToken(thriweCredilioUser.customerId, [benefitGroupId]);

    return { dashboardUrl: `${ThriweApiService.dashboardBaseUrl}${token}`, expiryDate: membership.expiryDate };
  }

  public async getRemovedCustomerValuePack(valuePackId: string, customerId: number): Promise<boolean> {
    const removedAndSuccessValuePack = await CustomerValuePack.query()
      .where({
        valuePackId,
        customerId,
      })
      .andWhere((whereQuery) => {
        whereQuery.where(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS);
        whereQuery.orWhere(CustomerValuePack.queryColumn('isDeleted'), true);
      })
      .orderBy('createdAt', 'desc')
      .limit(2);

    let wasCustomerValuePackDeleted = false;
    if (!removedAndSuccessValuePack.length || removedAndSuccessValuePack.length === 0) {
      wasCustomerValuePackDeleted = false;
    } else if (removedAndSuccessValuePack.length === 1) {
      if (removedAndSuccessValuePack[0].isDeleted === true) {
        wasCustomerValuePackDeleted = true;
      } else {
        wasCustomerValuePackDeleted = false;
      }
    } else if (removedAndSuccessValuePack.length === 2) {
      if (
        removedAndSuccessValuePack[0].isDeleted === true &&
        removedAndSuccessValuePack[1].transactionStatus === PaymentTransactionStatusEnum.SUCCESS
      ) {
        wasCustomerValuePackDeleted = true;
      } else if (
        removedAndSuccessValuePack[0].transactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
        removedAndSuccessValuePack[1].isDeleted === true
      ) {
        wasCustomerValuePackDeleted = false;
      }
    }
    return wasCustomerValuePackDeleted;
  }

  public async getPurchasedValuePacks(
    authUser: Mobile,
    valuePackId?: string,
  ): Promise<PurchasedValuePackApiResponseType | ValuePackType | null> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const customerValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customer.id)
      .andWhere(CustomerValuePack.queryColumn('isDeleted'), false)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    const newPurchasedValuePacks: PurchasedValuePackApiResponseType = {
      allVouchers: [],
      active: [],
      expired: [],
    };

    if (!valuePackId && (!customerValuePacks || customerValuePacks.length === 0)) {
      return newPurchasedValuePacks;
    }

    const CustomerValuePackReviews = await CustomerReviewService.getCustomerReview(
      customer.id,
      ReviewEntityNameEnum.VALUE_PACK,
    );

    for (const customerValuePack of customerValuePacks) {
      let updatedValuePack = customerValuePack;
      if (!customerValuePack.meta.dashboardUrl || !customerValuePack.expiryDate) {
        const wasCustomerValuePackDeleted = valuePackId
          ? await this.getRemovedCustomerValuePack(valuePackId, authUser.customerId)
          : false;
        updatedValuePack = await this.reprocessThriwe(customerValuePack, wasCustomerValuePackDeleted);
      }

      const { valuePack, expiryDate, transactionStatus, isRefunded, wasSuccessBefore } = updatedValuePack;
      const currentDate = DateTime.now();

      let rating;
      const valuePackReview = CustomerValuePackReviews?.find((review) => valuePack.id === review.entityId);
      if (valuePackReview) {
        rating = valuePackReview.rating;
      }

      const valuePackWithAction = {
        ...valuePack,
        expiryDate,
        tag: valuePack.tag,
        rating,
        purchaseDate: transactionStatus === PaymentTransactionStatusEnum.SUCCESS ? customerValuePack?.startDate : null,
        action: {
          screen: null,
          valuePackDashboardUrl: null,
          showPurchaseButton: false,
        },
      };

      if (
        (expiryDate && expiryDate < currentDate) ||
        [PaymentTransactionStatusEnum.OTHER, PaymentTransactionStatusEnum.REFUND].includes(transactionStatus) ||
        isRefunded ||
        wasSuccessBefore
      ) {
        newPurchasedValuePacks.expired.push({
          ...valuePackWithAction,
          tag: isRefunded || transactionStatus === PaymentTransactionStatusEnum.REFUND ? 'REFUNDED' : 'EXPIRED',
        });
      } else if (transactionStatus === PaymentTransactionStatusEnum.SUCCESS) {
        const token = await ThriweApiService.generateJWTToken(String(customerValuePack.customerId), [
          customerValuePack.valuePackId,
        ]);
        const valuePackDashboardUrl = `${ThriweApiService.dashboardBaseUrl}${token}`;
        newPurchasedValuePacks.active.push({
          ...valuePackWithAction,
          action: {
            ...valuePackWithAction.action,
            screen: ValuePackScreenEnum.VALUE_PACK_WEBVIEW_DASHBOARD_SCREEN,
            valuePackDashboardUrl,
          },
        });
      }
    }

    newPurchasedValuePacks.allVouchers = newPurchasedValuePacks.active.concat(newPurchasedValuePacks.expired);

    if (valuePackId) {
      return newPurchasedValuePacks.allVouchers.find((valuePack) => valuePack.id === valuePackId) ?? null;
    }

    await this.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.VALUE_PACK_PURCHASED_LIST,
    });

    return newPurchasedValuePacks;
  }

  public async reprocessThriwe(
    customerValuePack: CustomerValuePack,
    wasCustomerValuePackDeleted: boolean,
  ): Promise<CustomerValuePack> {
    const { dashboardUrl, expiryDate } = await this.generateValuePackDashboardUrlAndExpiry(
      customerValuePack.customerId,
      customerValuePack.valuePackId,
      customerValuePack.id,
      wasCustomerValuePackDeleted,
    );

    const updatedValuePack = await CustomerValuePack.validateUpdate(customerValuePack.id, {
      meta: { ...customerValuePack.meta, dashboardUrl },
      expiryDate: DateTime.fromISO(expiryDate),
    });

    if (!updatedValuePack) {
      return customerValuePack;
    }
    return updatedValuePack;
  }

  public async getSpecialOfferValuePacks(authUser: Mobile, offerId: number): Promise<ValuePackType[]> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const customerEligibleOffer = await CustomerEligibleOffer.find(offerId);
    if (!customerEligibleOffer) {
      throw new UnProcessableException('No active offer found');
    }

    await customerEligibleOffer.load('specialOffer');
    if (!customerEligibleOffer?.specialOffer?.offerData?.valuePacks?.length) {
      throw new UnProcessableException('Value packs not found in offer');
    }
    const valuePackOfferData = customerEligibleOffer.specialOffer.offerData.valuePacks.map(
      (offerValuePack) => offerValuePack,
    );

    const offerValuePackIds = valuePackOfferData.map((offerValuePack) => offerValuePack.id);

    const customerActiveValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customer.id)
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    const activeValuePackIds = customerActiveValuePacks.map(
      (customerActiveValuePack) => customerActiveValuePack.valuePackId,
    );

    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
    const valuePacks = thriweBenefitGroups
      .map((benefitGroup) => {
        const offerValuePack = valuePackOfferData.find((vp) => vp.id === benefitGroup.objectId);
        return {
          ...this.processValuePack(benefitGroup),
          order: offerValuePack ? offerValuePack.order : Infinity,
          buyForAmount: 0,
        };
      })
      .filter((valuePack) => offerValuePackIds.includes(valuePack.id) && !activeValuePackIds.includes(valuePack.id))
      .sort((a, b) => a.order - b.order);

    if (!valuePacks.length) {
      throw new UnProcessableException('Value packs not found in offer');
    }

    return valuePacks;
  }

  public async purchaseSpecialOfferValuePack(
    authUser: Mobile,
    {
      offerId,
      valuePackId,
      isTermsAccepted,
      isComplementary,
    }: {
      offerId: number;
      valuePackId: string;
      isTermsAccepted: boolean;
      isComplementary: boolean;
    },
  ): Promise<ValuePackPurchaseResponseType> {
    const customerEligibleOffer = await CustomerEligibleOffer.find(offerId);
    if (!customerEligibleOffer) {
      throw new UnProcessableException('No active offer found');
    }

    await customerEligibleOffer.load('specialOffer');
    if (!customerEligibleOffer?.specialOffer?.offerData?.valuePacks?.length) {
      throw new UnProcessableException('Value packs not found in offer');
    }

    const valuePackPurchaseResponse = await this.purchaseValuePack(authUser, {
      valuePackId,
      isTermsAccepted,
      isComplementary,
    });

    await CustomerEligibleOffer.validateUpdate(customerEligibleOffer.id, { isAvailed: true });

    return valuePackPurchaseResponse;
  }

  public async getThriweStatus(authUser: Mobile, orderId: string): Promise<ThriweStatusResponseDataType> {
    const customerPaymentTransaction = await PaymentTransaction.query()
      .where({
        orderId,
        customerId: authUser.customerId,
      })
      .first();

    if (!customerPaymentTransaction) {
      throw new UnProcessableException('No transaction found');
    }

    if (customerPaymentTransaction.transactionStatus !== PaymentTransactionStatusEnum.SUCCESS) {
      throw new UnProcessableException('Transaction should successful before assign value pack');
    }

    const customerValuePack = await CustomerValuePack.query()
      .where({
        customerId: customerPaymentTransaction.customerId,
        orderId: customerPaymentTransaction.orderId,
        transactionId: customerPaymentTransaction.id,
      })
      .first();

    if (!customerValuePack) {
      throw new UnProcessableException('Value pack not found');
    }

    return {
      status: customerValuePack.transactionStatus,
      ...(customerValuePack?.transactionStatus === PaymentTransactionStatusEnum.SUCCESS
        ? {
            dashboardUrl: customerValuePack.meta?.dashboardUrl ?? '',
            waitTime: 5,
          }
        : {}),
    };
  }

  private filteredCategories(valuePackGroups: ValuePackType[] | ValuePackGroupListType[]): string[] {
    return _.filter(
      _.uniq(
        _.flatMap(valuePackGroups, (valuePack) => {
          return _.map(_.split(valuePack.category, ','), (category) => _.trim(category)).filter(
            (category) => !!category,
          );
        }),
      ),
      (category) =>
        Object.values(ValuePackCategoryEnum)
          .map((valuePack) => _.toLower(valuePack))
          .includes(_.toLower(category) as ValuePackCategoryEnum),
    );
  }

  public async createCustomerTimeline(value: {
    customerId: number;
    status: TimelineStatusEnum;
    valuePackId?: string;
    groupId?: string;
  }): Promise<CustomerTimeline> {
    const { customerId, status, valuePackId, groupId } = value;
    const meta = Object.assign({}, { valuePackId, groupId });
    return await CustomerTimeline.validateCreate({ customerId, status, meta });
  }

  public async shareValuePack(
    authUser: Mobile,
    { valuePackId, groupId }: { valuePackId?: string; groupId?: string },
  ): Promise<{ shareableText: string; shareableTextHTML: string }> {
    if (!valuePackId && !groupId) {
      throw new UnProcessableException('Please provide Value pack id or group id');
    }
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const thriweBenefitGroups = await ThriweApiService.getAllBenefitGroupsWithDetails(customer.id);
    const valuePacks = thriweBenefitGroups.map((benefitGroup) => this.processValuePack(benefitGroup));

    if (valuePacks && valuePacks.length > 0 && (!!valuePackId || !!groupId)) {
      const selectedValuePack = valuePacks.find(
        (valuePack) => valuePack.id === valuePackId || valuePack.groupId === groupId,
      );
      if (selectedValuePack) {
        const shareableText = this.getLinkText(customer.fullName, selectedValuePack);
        const shareableTextHTML = this.getLinkTextHtml(customer.fullName, selectedValuePack);
        return { shareableText, shareableTextHTML };
      }
    }
    return { shareableText: '', shareableTextHTML: '' };
  }

  public getLinkText(fullName: string, valuePack: ValuePackType): string {
    const offerBands = valuePack.valuePackOffers.map((offer) => offer.brand.trim());
    const brandNames = Utils.convertArrayValuesToString(offerBands);

    return `Hey!\n\n${fullName} shared an amazing offer to you.\n\n${Utils.removeAnyHtmlTag(
      valuePack.name,
    )}\n\nGet popular brand gift cards at up to 90% off for ${brandNames}! Discount offers worth ₹${
      valuePack.benefitWorth
    } on your favourite brands.\n\nGet it now!\n\n${Utils.getAppBaseUrl}/value-packs`;
  }

  public getLinkTextHtml(fullName: string, valuePack: ValuePackType): string {
    const offerBands = valuePack.valuePackOffers.map((offer) => offer.brand.trim());
    const brandNames = Utils.convertArrayValuesToString(offerBands);

    return `Hey!<br/><br/>${fullName} shared an amazing offer to you.<br/><br/>${Utils.removeAnyHtmlTag(
      valuePack.name,
    )}<br/><br/>Get popular brand gift cards at up to 90% off for ${brandNames}! Discount offers worth ₹${
      valuePack.benefitWorth
    } on your favourite brands.<br/><br/>Get it now!<br/><br/><a href="${Utils.getAppBaseUrl}/value-packs">${
      Utils.getAppBaseUrl
    }/value-packs</a>`;
  }

  public async getValuePackInvoice(
    authUser: Mobile,
    { valuePackId }: { valuePackId: string },
  ): Promise<{ pdfData: Buffer; filename: string }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const customerValuePack = await CustomerValuePack.findOneBy({ customerId: customer.id, valuePackId: valuePackId });
    if (!customerValuePack) {
      throw new UnProcessableException('Value pack not found');
    }

    if (!customerValuePack.documentId) {
      return this.generateValuePackInvoice(customerValuePack.customerId, {
        valuePackId: customerValuePack.valuePackId,
      });
    }

    const document = await Document.find(customerValuePack.documentId);
    const pdfData = await DocumentService.getPdfBufferFromS3(`value-pack/${document?.fileInfo?.storeName}`);
    return { pdfData: pdfData, filename: Utils.InvoiceFilename };
  }

  public async generateValuePackInvoice(
    customerId: number,
    { valuePackId, isComplementary }: { valuePackId: string; isComplementary?: boolean },
  ): Promise<{ pdfData: Buffer; filename: string }> {
    const customer = await Customer.query().where(Customer.queryColumn('id'), customerId).preload('mobile').first();

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    const customerValuePack = await CustomerValuePack.findOneBy({ customerId, valuePackId: valuePackId });
    if (!customerValuePack) {
      throw new UnProcessableException('Value pack not found');
    }

    let invoiceNumber: number;

    if (!customerValuePack.invoiceNumber) {
      const lastCustomerValuePackWithInvoiceNumber = await CustomerValuePack.query()
        .whereRaw(`${CustomerValuePack.queryColumn('invoiceNumber')} IS NOT NULL`)
        .orderByRaw(`${CustomerValuePack.queryColumn('invoiceNumber')} DESC`)
        .first();

      invoiceNumber = lastCustomerValuePackWithInvoiceNumber?.invoiceNumber
        ? Number(lastCustomerValuePackWithInvoiceNumber?.invoiceNumber) + 1
        : 1;

      await CustomerValuePack.validateUpdate(customerValuePack.id, {
        invoiceNumber: invoiceNumber,
      });
    } else {
      invoiceNumber = Number(customerValuePack.invoiceNumber);
    }

    const amount = isComplementary ? 0 : customerValuePack.price.toFixed(2);
    const rate = Number(amount);
    const taxableValue = isComplementary ? 0 : Utils.rate(customerValuePack.price);
    const cgst = isComplementary ? 0 : Utils.cgst(rate);
    const sgst = isComplementary ? 0 : Utils.sgst(rate);
    const igst = isComplementary ? 0 : Utils.igst();
    const grandTotal = amount;
    const date = customerValuePack.createdAt.toFormat('dd/MM/yyyy');

    const year = customerValuePack.createdAt.toFormat('yyyy-LL-dd');
    const financialYear = Utils.getFinancialYear(year);
    const invoiceSerialNumber = Utils.getInvoiceSerialNumber({ invoiceNumber, financialYear });

    const quantity = 1;
    const invoice: InvoiceDetails = {
      orderId: customerValuePack?.orderId,
      contactNumber: customer.mobile.mobile,
      invoiceNo: invoiceSerialNumber,
      date: date,
      quantity: quantity,
      name: customer?.fullName,
      id: customer?.code,
      brandPackName: customerValuePack?.valuePack.name,
      rate: rate,
      amount: amount,
      taxableValue: taxableValue,
      cgst: cgst,
      sgst: sgst,
      igst: igst,
      grandTotal: grandTotal,
      sac: Utils.InvoiceSacNumber,
    };

    const filename = Utils.InvoiceFilename;
    const pdfData = await CustomerService.generateInvoice(invoice);
    const fileName = `${customerValuePack.customerId}_${customerValuePack.valuePackId}.pdf`;
    const document = await DocumentService.uploadPdfToS3({
      customerId,
      fileBuffer: pdfData,
      fileName,
      fileType: FileTypeEnum.INVOICE,
      productType: AirpayTransactionProductTypeEnum.VALUE_PACK,
    });
    await CustomerValuePack.validateUpdate(customerValuePack.id, { documentId: document.id });
    return { pdfData, filename };
  }

  public getNovioGuarantee(): ValuePackNovioGuaranteeType {
    return {
      header: {
        title: 'novio Guarantee',
        icon: 'https://cdn.novio.in/static/icons/1.svg',
      },
      items: [
        {
          title: 'No-questions-asked refund policy on any incorrect debit',
          subTitle: '100% trust while making any transactions with novio',
          icon: 'https://cdn.novio.in/static/icons/3.svg',
        },
      ],
    };
  }

  public async getCustomerPurchasedValuePack(customerId: number): Promise<CustomerValuePack[]> {
    const currentDate = DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss');
    const purchasedActiveValuePacks = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), customerId)
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .andWhere('expiryDate', '>', currentDate)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');

    return purchasedActiveValuePacks;
  }

  public async getCustomerValuePackReport({
    page,
    limit,
    fromDate,
    toDate,
    utmOrgCode,
  }: {
    page: number;
    limit: number;
    fromDate?: string;
    toDate?: string;
    utmOrgCode: string;
  }): Promise<SimplePaginatorContract<OrgCustomerValuePacksType>> {
    const orgCustomerValuePacks = new Map();
    const valuePacks = await this.orgCustomerValuePacks({
      from: fromDate,
      to: toDate,
      utmOrgCode,
    });

    const groupedByValuePackId = valuePacks.reduce(
      (
        accumulator: {
          [key: string]: CustomerValuePack[];
        },
        currentValue: CustomerValuePack,
      ) => {
        const valuePackId = currentValue.valuePackId;
        if (!accumulator[valuePackId]) {
          accumulator[valuePackId] = [];
        }
        accumulator[valuePackId].push(currentValue);
        return accumulator;
      },
      {},
    );

    for (const [id, customerValuePacks] of Object.entries(groupedByValuePackId)) {
      const customerAges = _.filter(
        _.map(customerValuePacks, (customerValuePack) => {
          const birthDate = customerValuePack?.customer?.birthDate;
          if (!birthDate) {
            return 0;
          }
          const now = DateTime.now();
          return now.diff(birthDate, 'years').years;
        }),
      );
      const averageAge = customerAges.length ? Math.round(_.mean(customerAges)) : 'NA';

      const customerBureauScores = _.filter(
        _.map(customerValuePacks, (customerValuePack) => customerValuePack?.customer?.meta?.bureauScore),
      );

      const averageScore = customerBureauScores.length ? Math.round(_.mean(customerBureauScores)) : 'NA';

      const brandPackId = id;
      const packName = customerValuePacks[0].valuePack.name;
      const countOfBrands = customerValuePacks[0].valuePack.valuePackOffers.length;
      const offerBrands = customerValuePacks[0].valuePack.valuePackOffers
        .map((valuePackOffer) => valuePackOffer.brand)
        .join(', ');
      const category = customerValuePacks[0].valuePack.category;
      const brandPackPrice = customerValuePacks[0].valuePack.buyForAmount;

      const { countOfActivePurchases, countOfInActivePurchases } = customerValuePacks.reduce(
        (purchaseCounts, valuePackItem) => {
          const { expiryDate } = valuePackItem;
          if (new Date(expiryDate.toString()) > new Date()) {
            purchaseCounts.countOfActivePurchases++;
          } else {
            purchaseCounts.countOfInActivePurchases++;
          }
          return purchaseCounts;
        },
        { countOfActivePurchases: 0, countOfInActivePurchases: 0 },
      );

      const countOfTotalPurchases = customerValuePacks.length;

      orgCustomerValuePacks.set(brandPackId, {
        brandPackId,
        packName,
        countOfBrands,
        offerBrands,
        category,
        brandPackPrice,
        countOfActivePurchases,
        countOfInActivePurchases,
        countOfTotalPurchases,
        averageAge,
        averageScore,
      });
    }

    const data = Array.from(orgCustomerValuePacks.values());
    const paginatedData = data.slice((page - 1) * limit, page * limit);

    return new SimplePaginator(data.length, paginatedData.length, Number(page), ...paginatedData);
  }

  public async initiateValuePackAndTransactionRefund(customerValuePack: CustomerValuePack): Promise<void> {
    try {
      const customerPaymentTransaction = await PaymentTransaction.query()
        .where(PaymentTransaction.queryColumn('id'), customerValuePack.transactionId)
        .first();
      if (!customerPaymentTransaction) {
        throw 'Payment transaction not found';
      }

      const refundResponse = await PaymentGateway.initiateTransactionRefund(
        customerPaymentTransaction.customerId,
        customerPaymentTransaction,
      );

      await CustomerValuePack.updateOneBy(
        { id: customerValuePack.id },
        {
          transactionStatus: PaymentTransactionStatusEnum.REFUND,
          isRefunded: refundResponse.isRefundSuccess,
          wasSuccess: true,
        },
      );

      await PaymentTransaction.updateOneBy(
        { id: customerPaymentTransaction.id },
        {
          transactionStatus: PaymentTransactionStatusEnum.REFUND,
          isRefunded: refundResponse.isRefundSuccess,
          wasSuccess: true,
        },
      );
    } catch (error) {
      await CustomerValuePack.updateOneBy(
        { id: customerValuePack.id },
        {
          remark: _.isString(error) ? error : error?.message ?? error.messages ?? error,
        },
      );
    }
  }

  private async orgCustomerValuePacks(payload: {
    from?: string;
    to?: string;
    utmOrgCode: string;
  }): Promise<CustomerValuePack[]> {
    return CustomerValuePack.query()
      .innerJoin(Customer.table, Customer.queryColumn('id'), CustomerValuePack.queryColumn('customerId'))
      .preload('customer')
      .if(payload.from && payload.to, (ifQuery) => {
        const fromDate = DateTime.fromFormat(
          DateTime.fromISO(payload.from as string).toFormat('yyyy-MM-dd'),
          'yyyy-MM-dd',
        )
          .startOf('day')
          .toUTC()
          .toSQL() as string;

        const toDate = DateTime.fromFormat(DateTime.fromISO(payload.to as string).toFormat('yyyy-MM-dd'), 'yyyy-MM-dd')
          .endOf('day')
          .toUTC()
          .toSQL() as string;

        ifQuery.andWhereBetween(CustomerValuePack.queryColumn('createdAt'), [fromDate, toDate]);
      })
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .andWhere(Customer.queryColumn('utmOrgCode'), '=', payload.utmOrgCode)
      .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc');
  }

  public getValuePackAssignStatus(transactionStatus: PaymentTransactionStatusEnum): string {
    let status: string = transactionStatus;
    if (transactionStatus === PaymentTransactionStatusEnum.SUCCESS) {
      status = 'ASSIGNED';
    } else if (transactionStatus === PaymentTransactionStatusEnum.REFUND) {
      status = 'FAILED(REFUNDED)';
    } else if (transactionStatus === PaymentTransactionStatusEnum.OTHER) {
      status = 'FAILED(OTHER)';
    }
    return status;
  }
}

export default new ValuePackService();
