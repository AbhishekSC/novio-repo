import Mobile from 'App/Models/Mobile';
import CreditCardApplicationService from './CreditCardApplicationService';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import CustomerCreditCardService from './CustomerCreditCardService';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import CustomerService from './CustomerService';
import Event from '@ioc:Adonis/Core/Event';
import ValuePackService from './ValuePackService';
import { defaultLenderIconImage } from 'Contracts/constants/creditCard';
import LenderService from './LenderService';
import { CustomerCreditCardScreenEnum, RblNovioCreditCardStatusEnum } from 'Contracts/enums/CustomerCreditCard';
import { LenderEnum } from 'Contracts/enums/Lender';
import DashboardSection, {
  ActionType,
  CtaType,
  DashboardHeadingType,
  DashboardSectionEnum,
  NovioProductsDataType,
} from 'App/Models/DashboardSection';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import { ValuePackGroupListTypeV2 } from 'Contracts/types/ValuePack';
import CreditCardService, { GetRecommendationType } from './CreditCardService';
import _ from 'lodash';
import CustomerEligibleOfferService from './CustomerEligibleOfferService';
import Customer from 'App/Models/Customer';
import FixedDepositMasterService, { FixedDepositMasterListType } from './FixedDepositMasterService';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import PersonalLoanMasterService, { PersonalLoanMasterListType } from './PersonalLoanMasterService';
import Utils from 'App/Utils/Utils';
import CredilioApiService from 'App/Libraries/CredilioApi';
import { D2cResumeLinkRequestType } from 'App/Libraries/CredilioApi/D2cResumeJourney';
import Env from '@ioc:Adonis/Core/Env';
import { AppPlatform } from 'Contracts/enums/Core';
import CustomerDevice from 'App/Models/CustomerDevice';
import CustomerStatusSubStatusMappingService from './CustomerStatusSubStatusMappingService';

export type NeedsAttentionResponseType = {
  applications?: NeedsAttentionApplicationType[];
  cards?: NeedsAttentionCardType[];
  brandPacks?: NeedsAttentionBrandPackType[];
};

export type NeedsAttentionApplicationType = {
  icon: string;
  text: string;
  cardName: string;
  nextActionScreen: CustomerScreenEnum;
};

export type NeedsAttentionCardType = {
  customerCreditCardId: number;
  lenderId: LenderEnum;
  icon: string;
  text: string;
  cardName: string;
  nextActionScreen: CustomerCreditCardScreenEnum | null;
};

export type NeedsAttentionBrandPackType = {
  icon: string;
  text: string;
  brandPackName: string;
  valuePackDashboardUrl: string;
};

export enum NeedsAttentionTitleEnum {
  CARDS = 'My cards',
  APPLICATIONS = 'Credit Card Application',
  VALUE_PACKS = 'Brand e-Voucher',
}

type DashboardSectionDetailsType = {
  heading: DashboardHeadingType | null;
  subHeading: DashboardHeadingType | null;
  backgroundImage: string | null;
  backgroundColor: string | null;
};

type DashboardSectionDataType =
  | BannerResponseType[]
  | FixedDepositMasterListType[]
  | PersonalLoanMasterListType[]
  | NovioProductsDataType[]
  | ValuePackGroupListTypeV2[]
  | PendingApplications[]
  | GetRecommendationType;

type DashboardOptionalType = {
  data?: DashboardSectionDataType;
  profilePicture?: string;
  displayText?: string;
  action?: ActionType;
  cta?: CtaType;
  enableShowMore?: boolean;
  banners?: BannerResponseType[];
};

export type DashboardSectionType = {
  section: DashboardSectionEnum;
  order: number;
  details: (DashboardSectionDetailsType & DashboardOptionalType) | null;
};

export type ResumeJourneyReturnType = {
  target: string;
  url: string;
  screen: string;
  app: {
    backButton: CustomerScreenEnum | '';
    appBarColor: string;
    appBarTextColor: string;
    appBarTitle: string;
  } | null;
};

type DashboardSectionReturnType = { order: number; data: DashboardSectionType }[];

export type NavBarResponseType = Partial<ActionType & { appBarTitleHtml: string; icon: string }>;

export type PendingApplications = {
  customerLeadId: number;
  icon: string;
  cardName: string;
  resumeLink: string;
  lenderId: LenderEnum;
  status: string;
  subStatus: string;
  nextAction: string;
};

class CustomerDashboardService {
  public async needsAttention(customerMobile: Mobile): Promise<NeedsAttentionResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: customerMobile });
    const data: NeedsAttentionResponseType = { applications: [], cards: [], brandPacks: [] };
    const [{ activeApplications }, creditCards, valuePacks] = await Promise.all([
      CreditCardApplicationService.getNeedsAttentionApplications(customer),
      CustomerCreditCardService.getCreditCards(customer.id),
      ValuePackService.getCustomerPurchasedValuePack(customer.id),
    ]);

    if (activeApplications.length) {
      const lenders = await LenderService.getAllLenders();
      for (const application of activeApplications) {
        const lenderInfo = lenders.find((lender) => lender.id === application.lenderId);
        if (lenderInfo && lenderInfo.id !== LenderEnum.CREDILIO_GILD) {
          data.applications?.push({
            icon: lenderInfo.icon || defaultLenderIconImage,
            text: NeedsAttentionTitleEnum.APPLICATIONS,
            cardName: application.cardName || '',
            nextActionScreen: CustomerScreenEnum.MY_APPLICATION_SCREEN,
          });
        }
      }
    }
    const { notVerifiedCardsCount } = CustomerCreditCardService.getVerifiedNonVerifiedCount(creditCards);
    if (notVerifiedCardsCount) {
      for (const creditCard of creditCards) {
        if (!creditCard.isVerified && creditCard.lenderId !== LenderEnum.CREDILIO_GILD) {
          data.cards?.push({
            customerCreditCardId: creditCard.customerCreditCardId,
            lenderId: creditCard.lenderId,
            icon: creditCard.lenderLogo || '',
            text: NeedsAttentionTitleEnum.CARDS,
            cardName: creditCard.creditCardVariantName || creditCard.lenderName,
            nextActionScreen: creditCard.action?.screen,
          });
        }
      }
    }
    for (const valuePack of valuePacks) {
      const dashboardUrl = valuePack.meta?.dashboardUrl as string;
      if (dashboardUrl) {
        data.brandPacks?.push({
          icon: valuePack.valuePack?.displayImageWeb || '',
          text: NeedsAttentionTitleEnum.VALUE_PACKS,
          brandPackName: valuePack.valuePack?.displayName || '',
          valuePackDashboardUrl: dashboardUrl,
        });
      }
    }
    Event.emit('clevertap:need_attention', {
      customerId: customer.id,
      pendingActions: notVerifiedCardsCount + activeApplications.length,
    });

    return data;
  }

  public async getStaticDashboard(): Promise<DashboardSectionType[]> {
    let dashboardDetails = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.DASHBOARD);
    if (dashboardDetails?.length) {
      return dashboardDetails;
    }

    dashboardDetails = await DashboardSection.query()
      .where(DashboardSection.queryColumn('isActive'), true)
      .orderBy(DashboardSection.queryColumn('order'));

    const { defaultBanners } = await this.getDashboardBanners();

    const sectionFetchers = [
      this.getDashboardExploreProducts({ dashBoardDetails: dashboardDetails }),
      this.getFixedDepositSection({ dashBoardDetails: dashboardDetails, defaultBanners }),
      this.getPersonalLoanSection({ dashBoardDetails: dashboardDetails, defaultBanners }),
      this.getDashboardFooter({ dashBoardDetails: dashboardDetails }),
    ];

    const allSections = await Promise.all(sectionFetchers);

    const fetchedSections = allSections.flat();
    const fetchedSectionsMap = new Map(fetchedSections.map((section) => [section.order, section]));

    const combinedSections: DashboardSectionReturnType = dashboardDetails.map((detail: DashboardSection) => {
      const fetchedData = fetchedSectionsMap.get(detail.order);
      if (fetchedData) {
        return fetchedData;
      } else {
        return {
          order: detail.order,
          data: {
            section: detail.section,
            order: detail.order,
            details: null,
          },
        };
      }
    });

    const sortedData = combinedSections.sort((a, b) => a.order - b.order).map((section) => section.data);
    await Cache.tags(CacheKeyEnum.DASHBOARD).put(CacheKeyEnum.DASHBOARD, sortedData, CacheDurationEnum.ONE_DAY);
    return sortedData;
  }

  public async getDynamicDashboard(
    authUser: Mobile,
    sections?: DashboardSectionEnum[],
  ): Promise<DashboardSectionType[]> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const staticComponents = await this.getStaticDashboard();
    const { defaultBanners, customerBanners } = await this.getDashboardBanners(customer.id);

    const dashboardDetails = await DashboardSection.query()
      .where(DashboardSection.queryColumn('isActive'), true)
      .if(sections && sections.length, (ifQuery) => {
        ifQuery.whereIn('section', sections ?? []);
      })
      .orderBy(DashboardSection.queryColumn('order'));

    const sectionFetchers = [
      this.getDashboardNavBar({ dashBoardDetails: dashboardDetails, firstName: customer.firstName }),
      this.getHeaderBanner({ dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.getValuePacks({ dashBoardDetails: dashboardDetails }),
      this.getPromotionalBanner({ customer, dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.getCoBrandedCreditCards({ dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.getOffersSection({ dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.getRecommendationSection({
        customerMobile: authUser,
        dashboardDetails,
        defaultBanners,
        customerBanners,
        sections,
      }),
      this.getCustomerCare({ dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.getDashboardTestimonials({ dashBoardDetails: dashboardDetails, defaultBanners, customerBanners }),
      this.pendingApplications({ customer, dashboardDetails, sections }),
    ];

    const allSections = await Promise.all(sectionFetchers);
    const fetchedSections = allSections.flat();
    const fetchedSectionsMap = new Map(fetchedSections.map((section) => [section.order, section]));

    const combinedSections: DashboardSectionReturnType = staticComponents.map((section: DashboardSectionType) => {
      const fetchedData = fetchedSectionsMap.get(section.order);
      return {
        order: section.order,
        data: fetchedData?.data ?? section,
      };
    });

    return combinedSections
      .sort((a, b) => a.order - b.order)
      .map((section) => section.data)
      .filter((section) => {
        if (section.section === DashboardSectionEnum.RECOMMENDATION) {
          return true;
        }
        return !!section.details;
      });
  }

  private async getDashboardNavBar({
    dashBoardDetails,
    firstName,
  }: {
    dashBoardDetails: DashboardSection[];
    firstName: string | null;
  }): Promise<DashboardSectionReturnType> {
    const navBarSection = dashBoardDetails.filter((section) => section.section === DashboardSectionEnum.NAV_BAR);
    if (!navBarSection) {
      return [];
    }

    return navBarSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            ...section.meta,
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            displayText: (section.meta.displayText ?? '').replace(
              '{{ name }}',
              _.startCase(_.lowerCase(firstName ?? '')),
            ),
          },
        },
      };
    });
  }

  private async getHeaderBanner({
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const headerBannerSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.HEADER_BANNER,
    );
    if (!headerBannerSection) {
      return [];
    }

    let banners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.HEADER_BANNER);

    if (!banners.length) {
      banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.HEADER_BANNER);
    }

    return headerBannerSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: banners,
          },
        },
      };
    });
  }

  private async getPromotionalBanner({
    customer,
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    customer: Customer;
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const promotionalBannerSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.PROMOTIONAL_BANNER,
    );
    if (!promotionalBannerSection) {
      return [];
    }

    let promotionalBanners = defaultBanners.filter(
      (banner) => !banner.section || banner.section === DashboardSectionEnum.PROMOTIONAL_BANNER,
    );

    const dynamicBanners = customerBanners.filter(
      (banner) => !banner.section || banner.section === DashboardSectionEnum.PROMOTIONAL_BANNER,
    );
    if (dynamicBanners.length) {
      promotionalBanners = dynamicBanners.concat(promotionalBanners);
    }

    const customerSpecialOffers = await CustomerEligibleOfferService.getCustomerSpecialOffers(
      customer,
      CustomerScreenEnum.CUSTOMER_DASHBOARD,
    );
    if (customerSpecialOffers.length) {
      promotionalBanners = customerSpecialOffers.concat(promotionalBanners);
    }

    if (customer.showSbm) {
      await customer.load('customerSbmLeadDetails');
      if (
        ![CredilioGildStatusEnum.APPLICATION_REJECTED, CredilioGildStatusEnum.CARD_ISSUED].includes(
          customer.customerSbmLeadDetails?.status,
        )
      ) {
        const sbmBanner = await OfferBannerService.getBanner({
          type: OfferBannerTypeEnum.SBM_CARD,
          screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
          section: DashboardSectionEnum.PROMOTIONAL_BANNER,
        });
        promotionalBanners = sbmBanner.concat(promotionalBanners);
      } else if (customer.customerSbmLeadDetails?.cardIssued) {
        const sbmBanner = await OfferBannerService.getBanner({
          type: OfferBannerTypeEnum.SBM_CARD_ISSUED,
          screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
          section: DashboardSectionEnum.PROMOTIONAL_BANNER,
        });
        promotionalBanners = sbmBanner.concat(promotionalBanners);
      }
    }

    return promotionalBannerSection.map((section) => {
      if (!promotionalBanners?.length) {
        return {
          order: section.order,
          data: {
            section: section.section,
            order: section.order,
            details: null,
          },
        };
      }

      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: _.orderBy(promotionalBanners, ['order'], ['asc']),
          },
        },
      };
    });
  }

  private getDashboardExploreProducts({
    dashBoardDetails,
  }: {
    dashBoardDetails: DashboardSection[];
  }): DashboardSectionReturnType {
    const exploreProductsSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.EXPLORE_PRODUCTS,
    );
    if (!exploreProductsSection) {
      return [];
    }

    return exploreProductsSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: _.orderBy(section.meta?.productsData, 'order', 'asc'),
          },
        },
      };
    });
  }

  private async getValuePacks({
    dashBoardDetails,
  }: {
    dashBoardDetails: DashboardSection[];
  }): Promise<DashboardSectionReturnType> {
    const valuePackSection = dashBoardDetails.find((section) => section.section === DashboardSectionEnum.VALUE_PACKS);
    if (!valuePackSection) {
      return [];
    }

    const valuePacks = await ValuePackService.getValuePacksByIds({
      valuePackIds: valuePackSection.meta.valuePackIds ?? [],
      grouped: true,
    });

    return [
      {
        order: valuePackSection.order,
        data: {
          section: valuePackSection.section,
          order: valuePackSection.order,
          details: {
            heading: valuePackSection.heading,
            subHeading: valuePackSection.subHeading,
            backgroundImage: valuePackSection.backgroundImage,
            backgroundColor: valuePackSection.backgroundColor,
            cta: valuePackSection.meta.cta,
            data: valuePacks,
          },
        },
      },
    ];
  }

  private async getCoBrandedCreditCards({
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const coBrandedCreditCardsSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.CO_BRANDED_CREDIT_CARDS,
    );
    if (!coBrandedCreditCardsSection) {
      return [];
    }

    let banners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.CO_BRANDED_CREDIT_CARDS);

    if (!banners.length) {
      banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.CO_BRANDED_CREDIT_CARDS);
    }

    return coBrandedCreditCardsSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: banners,
          },
        },
      };
    });
  }

  private async getFixedDepositSection({
    dashBoardDetails,
    defaultBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const fixedDepositSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.FIXED_DEPOSIT,
    );
    if (!fixedDepositSection) {
      return [];
    }

    const fixedDepositDetails = await FixedDepositMasterService.getAllFixedDepositDetails();

    const banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.FIXED_DEPOSIT);

    return fixedDepositSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            ...section.meta,
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            banners,
            data: fixedDepositDetails?.slice(0, 6),
          },
        },
      };
    });
  }

  private async getOffersSection({
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const offersSection = dashBoardDetails.filter((section) => section.section === DashboardSectionEnum.OFFERS);
    if (!offersSection) {
      return [];
    }

    let banners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.OFFERS);

    if (!banners.length) {
      banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.OFFERS);
    }

    return offersSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: banners,
          },
        },
      };
    });
  }

  private async getPersonalLoanSection({
    dashBoardDetails,
    defaultBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const personalLoanSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.PERSONAL_LOAN,
    );
    if (!personalLoanSection) {
      return [];
    }

    const personalLoanDetails = await PersonalLoanMasterService.getPersonalLoanMasterList();

    const banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.PERSONAL_LOAN);

    return personalLoanSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            ...section.meta,
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            banners,
            data: personalLoanDetails?.slice(0, 2),
          },
        },
      };
    });
  }

  private async getRecommendationSection({
    customerMobile,
    dashboardDetails,
    defaultBanners,
    customerBanners,
    sections,
  }: {
    customerMobile: Mobile;
    dashboardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
    sections?: DashboardSectionEnum[];
  }): Promise<DashboardSectionReturnType> {
    const recommendationSection = dashboardDetails.filter(
      (section) => section.section === DashboardSectionEnum.RECOMMENDATION,
    );
    if (!recommendationSection || !recommendationSection.length) {
      return [];
    }
    if (recommendationSection.length && (!sections || !sections?.includes(DashboardSectionEnum.RECOMMENDATION))) {
      const section = recommendationSection[0];
      return [
        {
          order: section.order,
          data: {
            section: section.section,
            order: section.order,
            details: null,
          },
        },
      ];
    }

    const recommendationData = await CreditCardService.getRecommendation(customerMobile);

    // TODO: remove RBL check once RBL_NOVIO CUG is done
    recommendationData.recommendations = recommendationData.recommendations.filter(
      (el) => el.id !== 'CREDILIO_GILD_001' && el.id !== 'RBL_NOVIO_001' && el.id !== 'CREDILIO_GILD_002',
    );

    let banners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.RECOMMENDATION);

    if (!banners.length) {
      banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.RECOMMENDATION);
    }

    return recommendationSection.map((section) => {
      if (!recommendationData?.recommendations?.length) {
        return {
          order: section.order,
          data: {
            section: section.section,
            order: section.order,
            details: null,
          },
        };
      }

      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: recommendationData,
            banners,
          },
        },
      };
    });
  }

  private async getCustomerCare({
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const customerCareSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.CUSTOMER_CARE,
    );
    if (!customerCareSection) {
      return [];
    }

    let banners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.CUSTOMER_CARE);

    if (!banners.length) {
      banners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.CUSTOMER_CARE);
    }

    return customerCareSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: banners,
          },
        },
      };
    });
  }

  private async getDashboardTestimonials({
    dashBoardDetails,
    defaultBanners,
    customerBanners,
  }: {
    dashBoardDetails: DashboardSection[];
    defaultBanners: BannerResponseType[];
    customerBanners: BannerResponseType[];
  }): Promise<DashboardSectionReturnType> {
    const testimonialSection = dashBoardDetails.filter(
      (section) => section.section === DashboardSectionEnum.TESTIMONIALS,
    );
    if (!testimonialSection) {
      return [];
    }

    let testimonialBanners = customerBanners.filter((banner) => banner.section === DashboardSectionEnum.TESTIMONIALS);

    if (!testimonialBanners.length) {
      testimonialBanners = defaultBanners.filter((banner) => banner.section === DashboardSectionEnum.TESTIMONIALS);
    }

    return testimonialSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: testimonialBanners,
          },
        },
      };
    });
  }

  private getDashboardFooter({
    dashBoardDetails,
  }: {
    dashBoardDetails: DashboardSection[];
  }): DashboardSectionReturnType {
    const footerSection = dashBoardDetails.filter((section) => section.section === DashboardSectionEnum.FOOTER);
    if (!footerSection) {
      return [];
    }

    return footerSection.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
          },
        },
      };
    });
  }

  private async getDashboardBanners(
    customerId?: number,
  ): Promise<{ defaultBanners: BannerResponseType[]; customerBanners: BannerResponseType[] }> {
    const defaultBanners = await OfferBannerService.getBanner({
      screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
      type: OfferBannerTypeEnum.PROMOTIONS,
    });

    let customerBanners: BannerResponseType[] = [];
    if (customerId) {
      customerBanners = await OfferBannerService.getDynamicBanner({
        screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
        type: OfferBannerTypeEnum.PROMOTIONS,
        customerId,
      });
    }

    return {
      defaultBanners,
      customerBanners,
    };
  }

  public async getNavUrls(): Promise<{
    rblNovio: NavBarResponseType;
    sbm: NavBarResponseType;
    novioRewards: NavBarResponseType;
  }> {
    const dashboardDetails = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.DASHBOARD);

    let sbmAction;
    if (dashboardDetails) {
      const productExplorerSection = (dashboardDetails as DashboardSectionType[]).find(
        (item) => item.section === DashboardSectionEnum.EXPLORE_PRODUCTS,
      );
      const explorerSections = productExplorerSection?.details?.data;
      if (explorerSections) {
        sbmAction = (explorerSections as NovioProductsDataType[]).find(
          (item) => (item as NovioProductsDataType).text === 'Secured Card',
        )?.action;
      }
    }

    if (!sbmAction) {
      const data = await DashboardSection.query()
        .andWhere(DashboardSection.queryColumn('section'), DashboardSectionEnum.EXPLORE_PRODUCTS)
        .orderBy(DashboardSection.queryColumn('order'))
        .first();
      sbmAction = data?.meta.productsData?.find((item) => item.text === 'Secured Card')?.action;
    }

    return {
      rblNovio: {
        url: this.getRblUrl(),
        title: 'RBL Bank novio Credit Card',
        appBarTitleHtml: `<p>RBL Bank <img src='https://cdn.credilio.in/banner/rbl-novio-app-bar-logo-dmu36.png'> Credit Card</p>`,
        appBarColor: '#000000',
        appBarTextColor: '#FFFFFF',
      },
      sbm: {
        ...sbmAction,
      },
      novioRewards: {
        url: this.getNovioRewardsUrl(),
        title: 'novio Rewards',
        appBarTitleHtml: `novio Rewards`,
        appBarColor: '#FFFFFF',
        appBarTextColor: '#000000',
      },
    };
  }

  private getRblUrl(): string {
    return Env.get('CREDILIO_CUSTOMER_BASE_URL') + '/v2/novio/credit-card/coming-soon/RBL_NOVIO_001?target=WEBVIEW';
  }

  private getNovioRewardsUrl(): string {
    return Env.get('CREDILIO_CUSTOMER_BASE_URL') + '/v2/novio/credit-card/reward?target=WEBVIEW';
  }

  public async d2cResumeJourney(
    authUser: Mobile,
    { lenderId }: { lenderId: string },
  ): Promise<ResumeJourneyReturnType> {
    if (lenderId !== LenderEnum.RBL_NOVIO) {
      return {
        target: OfferBannerTargetEnum.INAPP,
        url: '',
        screen: CustomerScreenEnum.D2C_LEAD_REDIRECTION_SCREEN,
        app: {
          backButton: '',
          appBarColor: '',
          appBarTextColor: '',
          appBarTitle: '',
        },
      };
    }

    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const requestData: D2cResumeLinkRequestType = {
      mobile: customer.mobile.mobile,
    };
    const customerId = customer.id;
    const response = await CredilioApiService.d2cResumeLink(customerId, requestData);

    const target: OfferBannerTargetEnum.WEBVIEW | OfferBannerTargetEnum.INAPP = OfferBannerTargetEnum.WEBVIEW;
    const isWebView = target === OfferBannerTargetEnum.WEBVIEW;

    const result: ResumeJourneyReturnType = {
      target,
      url: isWebView && response.success ? response.data?.redirectUrl ?? '' : '',
      screen: isWebView ? '' : CustomerScreenEnum.CUSTOMER_DASHBOARD,
      app: isWebView
        ? {
            backButton: CustomerScreenEnum.CUSTOMER_DASHBOARD,
            appBarColor: '#000000',
            appBarTextColor: '#FFFFFF',
            appBarTitle: 'RBL Bank Novio Credit Card',
          }
        : {
            backButton: '',
            appBarColor: '',
            appBarTextColor: '',
            appBarTitle: '',
          },
    };

    return result;
  }

  public async getTokenUrl(
    authUser: Mobile,
    payload: {
      target: OfferBannerTargetEnum;
      targetUrl: string;
    },
  ): Promise<{
    url: string;
  }> {
    try {
      if (
        payload.target === OfferBannerTargetEnum.WEBVIEW &&
        payload.targetUrl?.includes(Env.get('CREDILIO_CUSTOMER_BASE_URL')) &&
        !payload.targetUrl
          ?.toLocaleLowerCase()
          ?.startsWith(`${Env.get('CREDILIO_CUSTOMER_BASE_URL')}/v2/novio`.toLocaleLowerCase()) &&
        !payload?.targetUrl.includes('token')
      ) {
        const customer = await CustomerService.getCustomer({ mobile: authUser });
        const token = await CustomerService.generateCredilioToken(customer);

        payload.targetUrl += payload.targetUrl?.includes('?') ? `&` : `?`;
        payload.targetUrl += `token=${token}`;
      }
      return { url: payload.targetUrl };
    } catch (error) {
      return { url: payload.targetUrl };
    }
  }

  public async getNavbar(authUser: Mobile): Promise<{ rblNovio: NavBarResponseType }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer.id });

    const isRblNovioCardIssued = customer.rblNovioLeadStatus === RblNovioCreditCardStatusEnum.CARD_ISSUED;
    const url = isRblNovioCardIssued
      ? this.getRblMyCardUrl(deviceInformation?.platform as AppPlatform)
      : this.getRblUrl();

    return {
      rblNovio: {
        icon: isRblNovioCardIssued ? 'issued' : 'default',
        url,
        title: 'RBL Bank Novio Credit Card',
        appBarTitleHtml: `<p>RBL Bank <img src='https://cdn.credilio.in/banner/rbl-novio-app-bar-logo-dmu36.png'> Credit Card</p>`,
        appBarColor: '#000000',
        appBarTextColor: '#FFFFFF',
      },
    };
  }

  private getRblMyCardUrl(platform: AppPlatform): string {
    return platform === AppPlatform.IOS
      ? 'https://apps.apple.com/in/app/rbl-mycard/id1094968214'
      : 'https://play.google.com/store/apps/details?id=com.rbl.rblmycard';
  }

  private async pendingApplications({
    customer,
    dashboardDetails,
  }: {
    customer: Customer;
    dashboardDetails: DashboardSection[];
    sections?: DashboardSectionEnum[];
  }): Promise<DashboardSectionReturnType> {
    const todoSections = dashboardDetails.filter((section) => section.section === DashboardSectionEnum.TODO_ACTION);

    if (!todoSections.length) {
      return [];
    }

    const { activeApplications } = await CreditCardApplicationService.getNeedsAttentionApplications(customer);

    if (!activeApplications.length) {
      return [];
    }
    const lenders = await LenderService.getAllLenders();
    const allStatusMappings = await CustomerStatusSubStatusMappingService.getAll();

    const activeApplicationsData: PendingApplications[] = [];

    for (const application of activeApplications) {
      const lenderInfo = lenders.find((lender) => lender.id === application.lenderId);
      if (!application.lenderId || !lenderInfo || lenderInfo.id === LenderEnum.CREDILIO_GILD) {
        continue;
      }
      const statusData = await CustomerStatusSubStatusMappingService.getCustomerStatus(application, allStatusMappings);
      if (!statusData) {
        continue;
      }

      activeApplicationsData.push({
        customerLeadId: application.customerLeadId,
        icon: lenderInfo.icon ?? defaultLenderIconImage,
        cardName: application.cardName ?? '',
        status: statusData?.currentValue,
        subStatus: statusData?.subStatus,
        nextAction: statusData?.nextValue,
        resumeLink: application.resumeLink,
        lenderId: application.lenderId,
      });
    }

    if (!activeApplicationsData?.length) {
      return todoSections.map((section) => {
        return {
          order: section.order,
          data: {
            section: section.section,
            order: section.order,
            details: null,
          },
        };
      });
    }

    return todoSections.map((section) => {
      return {
        order: section.order,
        data: {
          section: section.section,
          order: section.order,
          details: {
            heading: section.heading,
            subHeading: section.subHeading,
            backgroundImage: section.backgroundImage,
            backgroundColor: section.backgroundColor,
            data: activeApplicationsData,
          },
        },
      };
    });
  }
}

export default new CustomerDashboardService();
