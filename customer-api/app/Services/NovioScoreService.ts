import NovioScoreTransactionService, { PurchaseNovioScorePlanResponseType } from './NovioScoreTransactionService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import NovioScorePlan from 'App/Models/NovioScorePlan';
import CustomerService, { InvoiceDetails } from './CustomerService';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import { CustomerScreenEnum, PanVerificationSourceEnum, PanValidationFlowEnum } from 'Contracts/enums/Customer';
import NovioScorePlanService from './NovioScorePlanService';
import Mobile from 'App/Models/Mobile';
import {
  NovioScorePlanTypeEnum,
  NovioScorePlanStatusEnum,
  NovioScoreDriverEnum,
  FdUserScenario,
} from 'Contracts/enums/NovioScore';
import CustomerNovioScorePlanService from './CustomerNovioScorePlanService';
import BureauApiService from 'App/Libraries/BureauApiService';
import {
  NovioScoreDriverResponseType,
  NovioScoreDetailsResponseType,
  NovioScoreNtcDetailsResponseType,
  VideoBureauSummaryType,
  NovioScorePlansResponseType,
  PdfReportDetailsType,
  PortfolioTrackingBannerType,
} from 'Contracts/types/NovioScore';
import NovioScoreHelperService from './NovioScoreHelperService';
import { FetchBureauSummaryResponseDataType } from 'App/Libraries/BureauApiService/FetchBureauSummary';
import { DateTime } from 'luxon';
import { GenerateNovioScoreStatusEnum, NovioScoreLanguageEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import NovioScoreApiService, { GenerateVideoResponseType } from '../Libraries/NovioScore';
import { GenerateAudioResponseType } from '../Libraries/NovioScore/GenerateAudio';
import { VideoPropsResponseType } from '../Libraries/NovioScore/GenerateVideoProps';
import Admin from 'App/Models/Admin';
import { VideoListType } from 'App/Libraries/NovioScore/GetVideoList';
import { NOVIO_SCORE_VIDEO_HISTORY_THUMBNAIL } from 'Contracts/constants/NovioScore';
import { GetVideoStatusResponseDataType } from 'App/Libraries/NovioScore/GetVideoStatus';
import {
  BureauRatingDisplayDetailsMapping,
  NOVIO_SCORE_EXPERT_BANNER_1,
  NOVIO_SCORE_FOOTER_BANNER,
  CreditScoreDriverHeaderBannerMapping,
  CRIF_REPORT_GRIEVANCE_URL,
  NOVIO_SCORE_LOCKED_VIDEO_THUMBNAIL,
  NOVIO_SCORE_VIDEO_THUMBNAIL,
  tagActionMapping,
  profileColorMapping,
  NovioScoreDriverRemarkDisplayValues,
  PaymentHistoryTips,
  CreditUtilizationTips,
  CreditMixTips,
  CreditAgeTips,
  CreditEnquiryTips,
  PORTFOLIO_TRACKING_BANNER_IMAGE,
} from 'Contracts/constants/NovioScore';
import { BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauSummaryDataType } from 'Contracts/types/Bureau';
import BureauReport from 'App/Models/BureauReport';
import Utils from 'App/Utils/Utils';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import Customer from 'App/Models/Customer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Event from '@ioc:Adonis/Core/Event';
import CustomerRegistrationService from './CustomerRegistrationService';
import BureauReportService from './BureauReportService';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import Application from '@ioc:Adonis/Core/Application';
import Document from 'App/Models/Document';
import DocumentService from './DocumentService';
import { FileTypeEnum } from 'Contracts/enums/Core';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import VoucherPricingService, { VoucherPricingTierEnum } from './VoucherPricingService';
import RewardBrandOffersService from './RewardBrandOffersService';
import NonCardedCustomerCtaService from './NonCardedCustomerCtaService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

class NovioScoreService {
  public async getScreen(
    authUser: Mobile,
  ): Promise<{ screen: CustomerScreenEnum; shouldCapturePersonalInfo: boolean }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    let bureauReportType = customer.bureauReportType;
    if (!bureauReportType) {
      const response = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
      bureauReportType = response?.bureauSummary ? BureauReportTypeEnum.BUREAU : BureauReportTypeEnum.NTC;
      await Customer.validateUpdate(customer.id, { bureauReportType });
    }

    let shouldCapturePersonalInfo = false;
    if (!customer.pan || !customer.birthDate || !customer.panVerificationSource) {
      shouldCapturePersonalInfo = true;
    }

    if (bureauReportType === BureauReportTypeEnum.NTC) {
      return { screen: CustomerScreenEnum.CREDIT_SCORE_NTC_SCREEN, shouldCapturePersonalInfo };
    }

    const haveActivePlan = await CustomerNovioScorePlanService.doesCustomerHaveActiveNovioScorePlan(customer.id);

    return haveActivePlan
      ? { screen: CustomerScreenEnum.CREDIT_SCORE_DETAIL_SCREEN, shouldCapturePersonalInfo }
      : { screen: CustomerScreenEnum.CREDIT_SCORE_PLAN_PURCHASE_SCREEN, shouldCapturePersonalInfo };
  }

  public async getPlans(
    authUser: Mobile,
    appVersion: string,
    simBindingSignature = '',
  ): Promise<NovioScorePlansResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const response = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);

    if (!response?.bureauSummary) {
      throw new UnProcessableException('Bureau Report Not Found');
    }

    const { bureauSummary } = response;

    const score = bureauSummary.score;
    const ratingDetails = BureauRatingDisplayDetailsMapping[bureauSummary?.rating];
    const { isCardIssued: isCardIssuedCustomer, lender: cardIssuedLender } = await CustomerService.hasCardIssued(
      customer.id,
    );
    const isUpiCustomer = customer.isUpiActive ?? false;
    const isNewCustomer = !isCardIssuedCustomer && !isUpiCustomer;
    const isYesBankCardIssued = isCardIssuedCustomer ? await CustomerService.hasYesBankCardIssued(customer.id) : false;
    const cobrandFdAmount = isCardIssuedCustomer
      ? await CustomerService.getCobrandFdAmount(customer.id, cardIssuedLender)
      : 0;
    const fdAmount = isYesBankCardIssued ? 25000 : cobrandFdAmount;
    const hasUsedFreeMonths = isCardIssuedCustomer
      ? await CustomerNovioScorePlanService.hasCustomerUsedFreeMonthsPlan(customer.id)
      : false;
    const eligiblePlans = await NovioScorePlanService.getEligiblePlans({
      isCardIssuedCustomer,
      isUpiCustomer,
      isNewCustomer,
      fdAmount,
      hasUsedFreeMonths,
      score,
      appVersion,
    });
    if (eligiblePlans?.length === 1) {
      eligiblePlans[0].isPreSelected = true;
    } else {
      const mostPopularPlan = eligiblePlans.find((plan) => plan.isPopular);

      if (mostPopularPlan) {
        mostPopularPlan.isPreSelected = true;
      }
    }

    const haveActivePlan = await CustomerNovioScorePlanService.doesCustomerHaveActiveNovioScorePlan(customer.id);
    const portfolioTrackingBanner = !haveActivePlan
      ? await this.getPortfolioTrackingBanner(customer, simBindingSignature, appVersion)
      : null;

    if (portfolioTrackingBanner) {
      const fdAmount =
        portfolioTrackingBanner.pricingTier !== VoucherPricingTierEnum.NON_CARDED
          ? (await CustomerService.getCobrandFdAmount(customer.id, cardIssuedLender)) || 0
          : 0;
      const scenario = this.getFdUserScenario(fdAmount);

      const eventPayload = {
        fdAmount: fdAmount,
        screenName: CustomerScreenEnum.CREDIT_SCORE_PLAN_PURCHASE_SCREEN,
        scenario,
        bannerName: portfolioTrackingBanner.title,
      };

      Object.assign(portfolioTrackingBanner, {
        viewEvent: {
          eventName: 'ns_fd_banner_viewed',
          analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
          eventProperties: eventPayload,
        },
      });

      if (portfolioTrackingBanner.cta.event?.eventProperties) {
        Object.assign(portfolioTrackingBanner.cta.event.eventProperties, eventPayload);
      }
    }

    return {
      scoreCardDetails: {
        score: String(score),
        color: ratingDetails?.color,
        title: ratingDetails?.title,
        rating: ratingDetails?.rating,
        minValue: ratingDetails?.min,
        maxValue: ratingDetails?.max,
      },
      isActiveNovioScoreUser: customer.meta?.isNovioScoreUser ?? false,
      plans: eligiblePlans,
      expertsBanners: [NOVIO_SCORE_EXPERT_BANNER_1],
      ...(portfolioTrackingBanner ? { portfolioTrackingBanner } : {}),
    };
  }

  public async purchasePlan(
    authUser: Mobile,
    planId: string,
    appVersion?: string,
  ): Promise<PurchaseNovioScorePlanResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const selectedPlan = await NovioScorePlan.findOneBy({ id: planId });

    if (!selectedPlan) {
      throw new UnProcessableException('Selected novio score plan not found');
    }

    const haveActivePlan = await CustomerNovioScorePlanService.doesCustomerHaveActiveNovioScorePlan(customer.id);
    if (haveActivePlan) {
      throw new UnProcessableException('You already have an active novio score plan');
    }

    // Set first use date if not already set
    if (!customer.firstNovioScoreInteractionAt) {
      await Customer.validateUpdate(customer.id, {
        firstNovioScoreInteractionAt: DateTime.now(),
      });
    }

    //Use this when we need to assign a free plan and but not store in the plan assignment table
    // if (selectedPlan.type === NovioScorePlanTypeEnum.BASIC) {
    //   return {
    //     customerCreditScorePlan: NovioScorePlanTypeEnum.BASIC,
    //     initiateTransaction: false,
    //     action: { screen: CustomerScreenEnum.CREDIT_SCORE_DETAIL_SCREEN },
    //   };
    // }

    const haveInProgressTransaction = await CustomerNovioScorePlanService.doesCustomerHaveInProgressTransaction(
      customer.id,
    );

    if (haveInProgressTransaction) {
      throw new UnProcessableException('Please wait for the previous transaction to complete');
    }

    if (!selectedPlan.discountedRate) {
      const customerNovioScorePlan = await this.assignFreeNovioScorePlan(customer, selectedPlan);
      const screen =
        customer.bureauReportType === BureauReportTypeEnum.BUREAU
          ? CustomerScreenEnum.CREDIT_SCORE_DETAIL_SCREEN
          : CustomerScreenEnum.CREDIT_SCORE_NTC_SCREEN;

      return {
        customerCreditScorePlan: customerNovioScorePlan?.planType || NovioScorePlanTypeEnum.BASIC,
        isPlanAssigned: true,
        initiateTransaction: false,
        action: { screen },
      };
    }
    return NovioScoreTransactionService.purchasePlan(customer, selectedPlan, appVersion);
  }

  public async handleNovioScorePlanAssignment(customer: Customer, customerPlan: CustomerNovioScorePlan): Promise<void> {
    const planDetails = customerPlan.meta?.planDetails;
    const startDate = DateTime.now().startOf('day');
    const endDate = startDate.plus({ days: planDetails?.validity ?? 0 }).endOf('day');

    if (customerPlan.status !== NovioScorePlanStatusEnum.ACTIVE) {
      await CustomerNovioScorePlan.updateOneBy(
        { id: customerPlan.id },
        {
          startDate,
          endDate,
          status: NovioScorePlanStatusEnum.ACTIVE,
        },
      );
    }

    if (!customer.meta?.isNovioScoreUser) {
      const meta = Object.assign({}, customer.meta, {
        isNovioScoreUser: true,
      });
      await Customer.validateUpdate(customer.id, {
        meta,
      });
    }

    try {
      const filePath = await this.getNovioScoreInvoice({
        customerId: customer.id,
        customerNovioScorePlanId: customerPlan.id,
        customer,
        customerPlan,
      });
      await unlink(filePath);
    } catch (error) {}

    // Get previous expired plan if exists
    const previousPlan = await CustomerNovioScorePlan.query()
      .where({
        customerId: customer.id,
        status: NovioScorePlanStatusEnum.EXPIRED,
      })
      .orderBy(CustomerNovioScorePlan.queryColumn('createdAt'), 'desc')
      .first();

    const oldPlan = previousPlan?.meta?.planDetails?.type || '';
    const eventPayload = {
      customerId: customer.id,
      newPlan: customerPlan.planType,
      oldPlan,
      planId: planDetails?.id,
      updateDate: startDate.toFormat('yyyy-MM-dd'),
      planExpired: previousPlan ? true : false,
      // autopay: 'false', // Dummy value for now
      // frequency: 'one_time', // Dummy value for now
    };

    Event.emit('clevertap:ns_plan_purchase_success', {
      ...eventPayload,
      step: CleverTapEventEnum.CT_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS,
    });
    Event.emit('mixpanel:ns_plan_purchase_success', {
      ...eventPayload,
      step: MixPanelEventsEnum.MP_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.NOVIO_SCORE_PLAN,
      status: 'success',
      payload: {
        customerId: customer.id,
        mobile: customer.mobile?.mobile,
        planId: planDetails?.id,
        planType: customerPlan.planType,
        amount: customerPlan.amount,
        startDate,
        endDate,
        bureauType: customer.bureauReportType,
        isEligibleForNovioScoreVideo: planDetails?.includesVideoReport ?? false,
        isEligibleForNovioScorePdf: planDetails?.includesPdfReport ?? false,
      },
    });
  }

  public async getNovioScoreDetails(
    authUser: Mobile,
    simBindingSignature = '',
    appVersion?: string,
  ): Promise<NovioScoreDetailsResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const customerPlan = await CustomerNovioScorePlanService.getActiveNovioScorePlan(customer.id);

    const bureauSummaryResponse = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
    const bureauSummary = bureauSummaryResponse?.bureauSummary;

    if (!bureauSummary) {
      throw new UnProcessableException('Bureau Summary Not Found');
    }

    const mobileNumber = authUser.mobile ?? customer.mobile?.mobile;

    const { hasLatestVideo, showVideoHistory } = await this.checkVideoHistory(customer.id, mobileNumber);

    // Fetch novio score details and calculate drivers
    const novioScoreDetails = await NovioScoreHelperService.getNovioScoreDetails(customer.id, bureauSummary);
    const novioScoreDrivers = NovioScoreHelperService.getNovioScoreDrivers(bureauSummary);

    // Generate video details and format expiry date if plan is active and video exists
    let videoContent = {} as {
      novioScoreVideoDetails?: { url: string; status: GenerateNovioScoreStatusEnum; thumbnail: string };
      novioScoreVideoBanner?: string;
    };
    const planExpiryDate = customerPlan ? Utils.formatDateWithOrdinal(customerPlan.endDate) : '';

    if (customerPlan?.meta?.planDetails?.includesVideoReport || hasLatestVideo) {
      const novioScoreVideoDetails = await this.generateNovioScoreVideo(authUser, bureauSummaryResponse);

      // Determine video banner
      videoContent = novioScoreVideoDetails
        ? { novioScoreVideoDetails }
        : { novioScoreVideoBanner: NOVIO_SCORE_LOCKED_VIDEO_THUMBNAIL };
    }

    // Enable video history access for Novio Score users with video history or generated videos
    const isActiveNovioScoreUser = !!customerPlan?.meta?.planDetails?.includesVideoReport || showVideoHistory;

    let canDownloadPdfReport = false;
    let pdfReportDetails = {} as PdfReportDetailsType;
    if (customerPlan?.meta?.planDetails?.includesPdfReport) {
      canDownloadPdfReport = true;
      pdfReportDetails = await this.getPdfReportDetails(customer, bureauSummary);
    }

    const portfolioTrackingBanner = !customerPlan
      ? await this.getPortfolioTrackingBanner(customer, simBindingSignature, appVersion)
      : null;

    if (portfolioTrackingBanner) {
      const fdAmount =
        portfolioTrackingBanner.pricingTier !== VoucherPricingTierEnum.NON_CARDED
          ? (await CustomerService.getCobrandFdAmount(customer.id)) || 0
          : 0;

      const scenario = this.getFdUserScenario(fdAmount);

      const eventPayload = {
        fdAmount: fdAmount,
        screenName: CustomerScreenEnum.CREDIT_SCORE_DETAIL_SCREEN,
        scenario,
        bannerName: portfolioTrackingBanner.title,
      };

      Object.assign(portfolioTrackingBanner, {
        viewEvent: {
          eventName: 'ns_fd_banner_viewed',
          analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
          eventProperties: eventPayload,
        },
      });

      if (portfolioTrackingBanner.cta.event?.eventProperties) {
        Object.assign(portfolioTrackingBanner.cta.event.eventProperties, eventPayload);
      }
    }

    // Build credit score details with plan expiry date
    const creditScoreDetails = {
      ...novioScoreDetails,
      scoreCardDetails: {
        ...novioScoreDetails.scoreCardDetails,
        planExpiryDate,
      },
    };

    return {
      creditScoreDetails,
      isActiveNovioScoreUser,
      isPlanActive: customerPlan ? customerPlan.status === NovioScorePlanStatusEnum.ACTIVE : false,
      creditScoreDrivers: novioScoreDrivers,
      customCreditScorePlan: customerPlan?.planType ?? null,
      accountDetails: NovioScoreHelperService.updateAccountDetails(bureauSummary.accountDetails),
      ...videoContent,
      improvementPlanBanner: '',
      pdfReportDetails,
      canDownloadPdfReport,
      reportIssueUrl: CRIF_REPORT_GRIEVANCE_URL,
      footerBanner: NOVIO_SCORE_FOOTER_BANNER,
      ...(portfolioTrackingBanner ? { portfolioTrackingBanner } : {}),
    };
  }

  public async getNovioScoreNtcDetails(
    authUser: Mobile,
    simBindingSignature = '',
    appVersion?: string,
  ): Promise<NovioScoreNtcDetailsResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    if (!customer.mobile?.mobile) {
      throw new UnProcessableException('Mobile number not found. Please try again after sometime.');
    }

    const customerPlan = await CustomerNovioScorePlanService.getActiveNovioScorePlan(customer.id);

    // Set first use date if not already set
    if (!customer.firstNovioScoreInteractionAt) {
      await Customer.validateUpdate(customer.id, {
        firstNovioScoreInteractionAt: DateTime.now(),
      });
    }

    const bureauReport = await BureauReport.findOneBy({
      customerId: customer.id,
      type: BureauReportTypeEnum.NTC,
    });
    const fetchDate = bureauReport?.fetchDate;

    let ntcPlanDetails: NovioScorePlan | null = null;
    let novioScoreVideoDetails;
    let planExpiryDate;
    if (customerPlan) {
      planExpiryDate = Utils.formatDateWithOrdinal(customerPlan.endDate);
    }

    const { hasLatestVideo } = await this.checkVideoHistory(customer.id, customer.mobile.mobile);

    if (customerPlan?.meta?.planDetails?.includesVideoReport || hasLatestVideo) {
      novioScoreVideoDetails = await this.generateNovioScoreVideo(authUser);
    } else {
      const ntcPlan = await NovioScorePlanService.getEligiblePlans({ isNtc: true });
      ntcPlanDetails = ntcPlan?.[0];
    }

    const scoreCardDetails = BureauRatingDisplayDetailsMapping[BureauRatingEnum.NEW_TO_CREDIT];

    const portfolioTrackingBanner = !customerPlan
      ? await this.getPortfolioTrackingBanner(customer, simBindingSignature, appVersion)
      : null;

    if (portfolioTrackingBanner) {
      const fdAmount =
        portfolioTrackingBanner.pricingTier !== VoucherPricingTierEnum.NON_CARDED
          ? await CustomerService.getCobrandFdAmount(customer.id)
          : 0;
      const scenario = this.getFdUserScenario(fdAmount);

      const eventPayload = {
        fdAmount: fdAmount,
        screenName: CustomerScreenEnum.CREDIT_SCORE_NTC_SCREEN,
        scenario,
        bannerName: portfolioTrackingBanner.title,
      };

      Object.assign(portfolioTrackingBanner, {
        viewEvent: {
          eventName: 'ns_fd_banner_viewed',
          analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
          eventProperties: eventPayload,
        },
      });

      if (portfolioTrackingBanner.cta.event?.eventProperties) {
        Object.assign(portfolioTrackingBanner.cta.event.eventProperties, eventPayload);
      }
    }

    return {
      scoreCardDetails: {
        ...scoreCardDetails,
        lastUpdateAt: Utils.formatDateWithOrdinal(fetchDate),
        planExpiryDate: planExpiryDate ?? '',
      },
      isActiveNovioScoreUser: customer.meta?.isNovioScoreUser ?? false,
      isPlanActive: customerPlan ? customerPlan.status === NovioScorePlanStatusEnum.ACTIVE : false,
      creditScorePlanDetails: ntcPlanDetails ?? null,
      ...(novioScoreVideoDetails
        ? { novioScoreVideoDetails }
        : { novioScoreVideoBanner: NOVIO_SCORE_LOCKED_VIDEO_THUMBNAIL }),
      footerBanner: NOVIO_SCORE_FOOTER_BANNER,
      ...(portfolioTrackingBanner ? { portfolioTrackingBanner } : {}),
    };
  }

  public async getNovioScoreDriverDetails(
    authUser: Mobile,
    creditScoreDriver: NovioScoreDriverEnum,
  ): Promise<NovioScoreDriverResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const summaryResponse = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
    if (!summaryResponse?.bureauSummary) {
      throw new UnProcessableException('Summary Data Not Found');
    }
    const { bureauSummary } = summaryResponse;

    let tag = '';
    const tips = NovioScoreHelperService.getTipsBanners(creditScoreDriver);
    const headerBanner = CreditScoreDriverHeaderBannerMapping[creditScoreDriver];
    let accountDetails = NovioScoreHelperService.updateAccountDetails(bureauSummary.accountDetails);
    if (creditScoreDriver === NovioScoreDriverEnum.PAYMENT_HISTORY) {
      tag = NovioScoreHelperService.getDelayedPaymentDetails(bureauSummary);
    } else if (creditScoreDriver === NovioScoreDriverEnum.CREDIT_USAGE) {
      // filter out all non-credit card accounts
      accountDetails = accountDetails.filter((account) => account.isCreditCardAccount);
      tag = NovioScoreHelperService.getCreditUtilizationRemark(bureauSummary);
    } else if (creditScoreDriver === NovioScoreDriverEnum.CREDIT_MIX) {
      tag = NovioScoreHelperService.getCreditMixRemark(bureauSummary);
    } else if (creditScoreDriver === NovioScoreDriverEnum.CREDIT_AGE) {
      tag = NovioScoreHelperService.getCreditAgeRemark(bureauSummary.creditAge);
    } else if (creditScoreDriver === NovioScoreDriverEnum.CREDIT_ENQUIRIES) {
      tag = NovioScoreHelperService.getCreditEnquiryRemark(bureauSummary);
      accountDetails = [];
    }

    const lastUpdatedDate = DateTime.fromISO(bureauSummary.lastUpdatedDate)?.isValid
      ? DateTime.fromISO(bureauSummary.lastUpdatedDate).toFormat('dd LLL yyyy')
      : '';
    const tagAction = tagActionMapping[creditScoreDriver];
    return {
      headerBanner,
      tag,
      tagAction,
      tips,
      totalEmis: bureauSummary.totalEmiCount,
      totalEmiPaidOnTime: bureauSummary.totalEmiOnTimeCount,
      totalOnTimePaymentPercentage: bureauSummary.totalOnTimePaymentPercentage,
      totalCreditCardBalance: bureauSummary.totalCreditCardAvailableBalance,
      totalCreditCardUsedBalance: bureauSummary.totalCreditCardUsedBalance,
      totalCreditCardLimit: bureauSummary.totalCreditCardLimit,
      totalCreditCardUtilization: bureauSummary.totalCreditCardUtilization,
      activeSecuredAccountCount: bureauSummary.totalActiveSecuredAccountCount,
      activeUnsecuredAccountCount:
        bureauSummary.totalActiveAccountsCount - bureauSummary.totalActiveSecuredAccountCount, //considering all non secured accounts as unsecured accounts
      totalActiveAccountsCount: bureauSummary.totalActiveAccountsCount,
      creditAge: bureauSummary.creditAge,
      totalSixMonthCreditEnquiryCount: bureauSummary.totalSixMonthCreditCardEnquiryCount,
      totalSixMonthLoanEnquiryCount: bureauSummary.totalSixMonthLoanEnquiryCount,
      ...(accountDetails.length ? { accountDetails } : {}),
      lastUpdatedDate,
      reportIssueUrl: CRIF_REPORT_GRIEVANCE_URL,
    };
  }

  public async generateNovioScoreVideo(
    authUser: Mobile,
    bureauSummaryResponse?: FetchBureauSummaryResponseDataType,
  ): Promise<{ url: string; status: GenerateNovioScoreStatusEnum; thumbnail: string }> {
    // Generate video bureau summary
    const videoBureauSummary = bureauSummaryResponse?.bureauSummary
      ? this.generateVideoBureauSummary(bureauSummaryResponse.bureauSummary)
      : undefined;

    const generateNovioScoreResponse = await NovioScoreApiService.generateVideo({
      customerId: authUser.customerId,
      mobile: authUser?.mobile,
      bureauSummary: bureauSummaryResponse?.bureauSummary,
      videoBureauSummary,
      language: NovioScoreLanguageEnum.ENGLISH,
    });

    return {
      url: generateNovioScoreResponse.url || '',
      status: generateNovioScoreResponse.status,
      thumbnail: NOVIO_SCORE_VIDEO_THUMBNAIL,
    };
  }

  public generateVideoBureauSummary(summaryReport: BureauSummaryDataType): VideoBureauSummaryType {
    const DEFAULT_COLOR = '#db370eff';
    const SCORE_MIN = 300;
    const SCORE_MAX = 900;

    // Extract score and rating
    const score = summaryReport.score ?? 0;
    const bureauRating = summaryReport.rating;
    const scoreRating = BureauRatingDisplayDetailsMapping[bureauRating]?.rating ?? '';
    const scoreColor = BureauRatingDisplayDetailsMapping[bureauRating]?.color ?? DEFAULT_COLOR;

    // Payment history - cache remark to avoid double calculation
    const onTimePayments = summaryReport.totalOnTimePaymentPercentage ?? 0;
    const paymentHistoryRemarkEnum = NovioScoreHelperService.getDelayedPaymentDetails(summaryReport);
    const paymentHistory = {
      value: `${onTimePayments}%`,
      remark: NovioScoreDriverRemarkDisplayValues[paymentHistoryRemarkEnum],
      color: profileColorMapping[paymentHistoryRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalEmiCount: summaryReport.totalEmiCount ?? 0,
      onTimeEmiCount: summaryReport.totalEmiOnTimeCount ?? 0,
    };

    // Credit usage - calculate actual limit used
    const creditUtilization = summaryReport.totalCreditCardUtilization ?? 0;
    const totalCreditCardLimit = summaryReport.totalCreditCardLimit ?? 0;
    const creditUsageRemarkEnum = NovioScoreHelperService.getCreditUtilizationRemark(summaryReport);
    const creditUsage = {
      value: `${creditUtilization} %`,
      remark: NovioScoreDriverRemarkDisplayValues[creditUsageRemarkEnum],
      color: profileColorMapping[creditUsageRemarkEnum]?.text ?? DEFAULT_COLOR,
      totalLimit: totalCreditCardLimit,
      limitUsed: summaryReport.totalCreditCardUsedBalance ?? 0,
    };

    // Credit mix - cache remark to avoid double calculation
    const totalActiveAccountsCount = summaryReport.totalActiveAccountsCount;

    const activeSecuredAccountPercentage = summaryReport.totalActiveSecuredAccountCount
      ? Math.round((summaryReport.totalActiveSecuredAccountCount / totalActiveAccountsCount) * 100)
      : 0;
    const creditMixRemarkEnum = NovioScoreHelperService.getCreditMixRemark(summaryReport);
    const creditMix = {
      value: `${activeSecuredAccountPercentage} %`,
      remark: NovioScoreDriverRemarkDisplayValues[creditMixRemarkEnum],
      color: profileColorMapping[creditMixRemarkEnum]?.text ?? DEFAULT_COLOR,
    };

    // Credit age - cache remark to avoid double calculation
    const creditAgeData = summaryReport.creditAge;
    const creditAgeRemarkEnum = NovioScoreHelperService.getCreditAgeRemark(creditAgeData);
    const creditAge = {
      value: `${summaryReport.creditAge?.years ?? 0}y ${summaryReport.creditAge?.months ?? 0}m`,
      remark: NovioScoreDriverRemarkDisplayValues[creditAgeRemarkEnum],
      color: profileColorMapping[creditAgeRemarkEnum]?.text ?? DEFAULT_COLOR,
    };

    // Credit enquiries - cache remark to avoid double calculation
    const totalSixMonthsEnquiriesCount = summaryReport.totalSixMonthsEnquiriesCount ?? 0;
    const creditEnquiriesRemarkEnum = NovioScoreHelperService.getCreditEnquiryRemark(summaryReport);
    const creditEnquiries = {
      totalSixMonthsEnquiriesCount,
      remark: NovioScoreDriverRemarkDisplayValues[creditEnquiriesRemarkEnum],
      color: profileColorMapping[creditEnquiriesRemarkEnum]?.text ?? DEFAULT_COLOR,
    };

    // Transform account details
    const accountDetailsArray = summaryReport.accountDetails ?? [];
    const accountDetails = NovioScoreHelperService.transformAccountDetails(accountDetailsArray);

    return {
      score,
      minScore: SCORE_MIN,
      maxScore: SCORE_MAX,
      scoreRating,
      scoreColor,

      paymentHistoryValue: paymentHistory.value,
      paymentHistoryRemark: paymentHistory.remark,
      paymentHistoryColor: paymentHistory.color,
      paymentHistoryTotalEmiCount: paymentHistory.totalEmiCount,
      paymentHistoryOnTimeEmiCount: paymentHistory.onTimeEmiCount,
      paymentHistoryBanner: PaymentHistoryTips[0],

      creditUsageValue: creditUsage.value,
      creditUsageRemark: creditUsage.remark,
      creditUsageColor: creditUsage.color,
      creditUsageTotalLimit: creditUsage.totalLimit,
      creditUsageLimitUsed: creditUsage.limitUsed,
      creditUsageBanner: CreditUtilizationTips[0],

      creditMixValue: creditMix.value,
      creditMixRemark: creditMix.remark,
      creditMixColor: creditMix.color,
      creditMixTotalActiveAccounts: Number(summaryReport.totalActiveAccountsCount) || 0,
      creditMixTotalActiveSecuredAccounts: summaryReport.totalActiveSecuredAccountCount ?? 0,
      creditMixTotalActiveUnSecuredAccounts:
        summaryReport.totalActiveAccountsCount - (summaryReport.totalActiveSecuredAccountCount ?? 0), //considering all non secured accounts as unsecured accounts
      creditMixBanner: CreditMixTips[0],

      creditAgeValue: creditAge.value,
      creditAgeRemark: creditAge.remark,
      creditAgeColor: creditAge.color,
      creditAgeBanner: CreditAgeTips[0],

      creditEnquiriesValue: creditEnquiries.totalSixMonthsEnquiriesCount,
      creditEnquiriesRemark: creditEnquiries.remark,
      creditEnquiriesColor: creditEnquiries.color,
      totalSixMonthLoanEnquiryCount: summaryReport.totalSixMonthLoanEnquiryCount ?? 0,
      totalSixMonthCreditEnquiryCount: summaryReport.totalSixMonthCreditCardEnquiryCount ?? 0,
      creditEnquiriesBanner: CreditEnquiryTips[0],

      accountDetails,
      activeSecuredAccountsCount: summaryReport.totalActiveSecuredAccountCount ?? 0,
      activeUnsecuredAccountsCount: summaryReport.totalActiveUnsecuredAccountCount ?? 0,
      activeVehicleLoanCount: summaryReport.totalActiveVehicleLoanCount ?? 0,
      activePersonalLoanCount: summaryReport.totalActivePersonalLoanCount ?? 0,
      activeHousingLoanCount: summaryReport.totalActiveHousingLoanCount ?? 0,
      activeEducationalLoanCount: summaryReport.totalActiveEducationalLoanCount ?? 0,
      activeBusinessLoanCount: summaryReport.totalActiveBusinessLoanCount ?? 0,
      activeAccountsCount: Number(summaryReport.totalActiveAccountsCount) || 0,
      closedAccountsCount: Number(summaryReport.totalInActiveAccountsCount) || 0,
      activeCreditCardCount: summaryReport.totalActiveCreditCardCount ?? 0,
    };
  }

  public async assignFreeNovioScorePlan(
    customer: Customer,
    novioScorePlan: NovioScorePlan,
  ): Promise<CustomerNovioScorePlan> {
    const startDate = DateTime.now().startOf('day');
    let endDate = startDate.plus({ days: novioScorePlan.validity ?? 0 }).endOf('day');

    let freePlanCurrentUsage: {
      freeSubscriptionsUsed?: number;
      hasUsedFreeMonths?: boolean;
      freeWindowStartDate?: string;
    } = {};

    if (novioScorePlan.freeMonths > 0) {
      const planValidity = novioScorePlan.validity ?? 30;
      const freeWindowTotalDays = novioScorePlan.freeMonths * planValidity;

      const { counter, freeWindowStartDate: existingWindowStart } =
        await CustomerNovioScorePlanService.numberOfFreeMonthsUsed(customer.id);

      const windowStart = existingWindowStart ? DateTime.fromISO(existingWindowStart) : startDate;
      const freeWindowEnd = windowStart.plus({ days: freeWindowTotalDays }).endOf('day');

      const remainingWindowDays = Math.max(0, Math.ceil(freeWindowEnd.diff(startDate, 'days').days));

      const cycleValidity = Math.min(planValidity, remainingWindowDays);
      endDate = startDate.plus({ days: cycleValidity }).endOf('day');

      const freeMonthsCount = counter + 1;
      const hasUsedFreeMonths = freeMonthsCount >= novioScorePlan.freeMonths || cycleValidity < planValidity;

      freePlanCurrentUsage = {
        freeSubscriptionsUsed: freeMonthsCount,
        hasUsedFreeMonths,
        freeWindowStartDate: windowStart.toISO() ?? '',
      };
    }

    const customerPlan = await CustomerNovioScorePlan.validateCreate({
      customerId: customer.id,
      planType: novioScorePlan.type,
      status: NovioScorePlanStatusEnum.ACTIVE,
      amount: novioScorePlan.discountedRate ?? 0,
      startDate,
      endDate,
      meta: {
        planDetails: novioScorePlan?.toObject() as ModelAttributes<NovioScorePlan>,
        ...freePlanCurrentUsage,
      },
    });

    await this.handleNovioScorePlanAssignment(customer, customerPlan);
    return customerPlan;
  }

  public async generateVideo(
    authUser: Mobile,
    {
      language,
    }: {
      language?: NovioScoreLanguageEnum;
    },
  ): Promise<GenerateVideoResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const haveActivePlan = await CustomerNovioScorePlanService.doesCustomerHaveActiveNovioScorePlan(customer.id);
    if (!haveActivePlan) {
      throw new UnProcessableException('You do not have an active novio score plan');
    }

    const fetchBureauSummaryResponse = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
    const bureauSummary = fetchBureauSummaryResponse?.bureauSummary;

    // Generate video bureau summary
    const videoBureauSummary = bureauSummary ? this.generateVideoBureauSummary(bureauSummary) : undefined;
    const generateNovioScoreResponse = await NovioScoreApiService.generateVideo({
      customerId: customer.id,
      mobile: customer?.mobile?.mobile,
      bureauSummary,
      videoBureauSummary,
      language: language || NovioScoreLanguageEnum.ENGLISH,
    });

    return generateNovioScoreResponse;
  }

  public async getVideoStatus(authUser: Mobile): Promise<GetVideoStatusResponseDataType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const getVideoStatusResponse = await NovioScoreApiService.getVideoStatus({
      customerId: customer.id,
      mobile: customer?.mobile?.mobile,
    });

    return getVideoStatusResponse;
  }

  public async getVideoList(authUser: Mobile): Promise<{ videoList: (VideoListType & { thumbnail: string })[] }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    return this.fetchAndProcessVideoList(customer.id, customer.mobile.mobile);
  }

  public async generateAudio(
    text: string,
    language: NovioScoreLanguageEnum,
    adminId: number,
  ): Promise<GenerateAudioResponseType> {
    const adminProfile = await Admin.find(adminId);
    if (!adminProfile || !adminProfile.mobile) {
      throw new UnProcessableException('Admin profile or mobile not found');
    }

    const generateAudioResponse = await NovioScoreApiService.generateAudio({
      text,
      language,
      adminId,
      mobile: adminProfile.mobile,
    });
    if (!generateAudioResponse.audioUrl) {
      throw new UnProcessableException('Error Generating Audio');
    }
    return {
      audioUrl: generateAudioResponse.audioUrl,
      duration: generateAudioResponse.duration,
    };
  }

  private async fetchAndProcessVideoList(
    customerId: number,
    mobile: number,
  ): Promise<{ videoList: (VideoListType & { thumbnail: string })[] }> {
    const getVideoListResponse = await NovioScoreApiService.getVideoList({
      customerId,
      mobile,
    });
    if (!getVideoListResponse.success || !getVideoListResponse.data || !getVideoListResponse.data.videoList) {
      throw new UnProcessableException('Error Fetching Videos');
    }
    const videoList = getVideoListResponse.data.videoList.map((video) => ({
      ...video,
      thumbnail: NOVIO_SCORE_VIDEO_HISTORY_THUMBNAIL,
    }));
    return { videoList };
  }

  private async getPortfolioTrackingBanner(
    customer: Customer,
    simBindingSignature: string,
    appVersion?: string,
  ): Promise<PortfolioTrackingBannerType | null> {
    await CustomerService.loadCustomerDetails(customer);
    const iobLeadDetails = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    if (
      iobLeadDetails?.cardIssued ||
      (customer.meta.userCategory &&
        [UserCategoryEnum.YES_BANK_NEW_USER, UserCategoryEnum.YES_BANK_INTERMEDIATE_USER].includes(
          customer.meta.userCategory,
        ))
    ) {
      return null;
    }

    const pricingTier = VoucherPricingService.getCustomerPricingTier({
      customerSbmLeadDetails: customer.customerSbmLeadDetails,
      customerDcbLeadDetails: customer.customerDcbLeadDetails,
      customerYesBankLeadDetails: customer.customerYesBankLeadDetails,
      customerSbmSummary: customer.customerSbmSummary,
      customerDcbSummary: customer.customerDcbSummary,
      customerIobLeadDetails: iobLeadDetails
        ? { isCardIssued: iobLeadDetails.cardIssued, fdAmount: iobLeadDetails.meta?.fdAmount }
        : null,
    });

    switch (pricingTier) {
      case VoucherPricingTierEnum.NON_CARDED:
        const cta = await NonCardedCustomerCtaService.getApplyNowCtaAction(customer, 'NOVIO_SCORE', appVersion);
        if (!cta) {
          return null;
        }
        return {
          title: 'Get an FD Credit Card. Get Portfolio Reports FREE',
          image: PORTFOLIO_TRACKING_BANNER_IMAGE,
          description: 'Apply with a ₹10,000 FD and unlock lifetime free access',
          buttonText: 'Apply Now',
          pricingTier: VoucherPricingTierEnum.NON_CARDED,
          cta,
        };
      case VoucherPricingTierEnum.TIER_2K:
        return {
          title: 'Portfolio Reports FREE for 3 Months',
          image: PORTFOLIO_TRACKING_BANNER_IMAGE,
          description: 'Upgrade your FD to ₹5,000 and unlock 3 months of free access',
          buttonText: 'Upgrade FD',
          cta: await RewardBrandOffersService.getUpgradeLimitCtaAction(customer, simBindingSignature, 'NOVIO_SCORE'),
          pricingTier: VoucherPricingTierEnum.TIER_2K,
        };
      case VoucherPricingTierEnum.TIER_5K:
        return {
          title: 'Get Portfolio Reports FREE Forever',
          image: PORTFOLIO_TRACKING_BANNER_IMAGE,
          description: 'Just upgrade your FD to ₹10,000 to unlock lifetime access',
          buttonText: 'Upgrade FD',
          cta: await RewardBrandOffersService.getUpgradeLimitCtaAction(customer, simBindingSignature, 'NOVIO_SCORE'),
          pricingTier: VoucherPricingTierEnum.TIER_5K,
        };
      default:
        return null;
    }
  }

  public async getVideoListAdmin(
    customerId: number,
  ): Promise<{ videoList: (VideoListType & { thumbnail: string })[] }> {
    const customer = await CustomerService.getCustomer({ customerId });

    return this.fetchAndProcessVideoList(customerId, customer.mobile.mobile);
  }

  public async getVideoProps({
    adminId,
    language,
    bureauSummary,
    generateAudio,
  }: {
    adminId: number;
    language: NovioScoreLanguageEnum;
    bureauSummary?: BureauSummaryDataType;
    generateAudio?: boolean;
  }): Promise<VideoPropsResponseType> {
    const adminProfile = await Admin.find(adminId);
    if (!adminProfile || !adminProfile.mobile) {
      throw new UnProcessableException('Admin profile or mobile not found');
    }

    // Generate video bureau summary if bureauSummary is provided
    const videoBureauSummary = bureauSummary ? this.generateVideoBureauSummary(bureauSummary) : undefined;
    const generateNovioScoreResponse = await NovioScoreApiService.getVideoProps({
      adminId,
      mobile: adminProfile.mobile,
      bureauSummary,
      videoBureauSummary,
      language,
      generateAudio,
    });

    if (!generateNovioScoreResponse?.videoProps) {
      throw new UnProcessableException('Error Generating Video Props');
    }

    return {
      videoProps: generateNovioScoreResponse?.videoProps,
      duration: generateNovioScoreResponse?.duration || 0,
    };
  }

  public async checkVideoHistory(
    customerId: number,
    mobile: number,
  ): Promise<{ hasLatestVideo: boolean; showVideoHistory: boolean }> {
    const videoStatusResponse = await NovioScoreApiService.getVideoStatus({
      customerId,
      mobile,
    });

    const hasValidStatus = [GenerateNovioScoreStatusEnum.SUCCESS, GenerateNovioScoreStatusEnum.IN_PROGRESS].includes(
      videoStatusResponse.status,
    );

    const createdAt = DateTime.fromISO(videoStatusResponse.createdAt || '');
    const oneMonthAgo = DateTime.now().minus({ months: 1 });

    // Has latest video: valid status, valid date, and within last month
    const hasLatestVideo = createdAt.isValid && createdAt > oneMonthAgo;

    const showVideoHistory = hasLatestVideo || hasValidStatus;

    return { hasLatestVideo, showVideoHistory };
  }

  public async generatePdfReport(authUser: Mobile): Promise<{ url: string; status: GenerateNovioScoreStatusEnum }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const bureauSummaryResponse = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
    const bureauSummary = bureauSummaryResponse?.bureauSummary;

    if (!bureauSummary) {
      throw new UnProcessableException('Bureau Summary Not Found');
    }

    const shouldRegenerate = !customer.isBureauReportPdfGenerated;

    const { url, status } = await NovioScoreApiService.generatePdfReport({
      customerId: customer.id,
      mobile: customer?.mobile?.mobile,
      pdfBureauSummary: NovioScoreHelperService.generatePdfBureauSummary(bureauSummary),
      customerDetails: {
        fullName: customer.fullName,
        pan: customer.pan,
        mobile: customer?.mobile?.mobile,
      },
      regenerate: shouldRegenerate,
    });
    if ([GenerateNovioScoreStatusEnum.IN_PROGRESS, GenerateNovioScoreStatusEnum.SUCCESS].includes(status)) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: true });
    }
    if (status === GenerateNovioScoreStatusEnum.FAILED) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: false });
    }
    return {
      url: url ?? '',
      status,
    };
  }

  public async getPdfStatus(authUser: Mobile): Promise<{ url: string; status: GenerateNovioScoreStatusEnum }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const { url, status } = await NovioScoreApiService.getPdfStatus({
      customerId: customer.id,
      mobile: customer?.mobile?.mobile,
    });

    if ([GenerateNovioScoreStatusEnum.IN_PROGRESS, GenerateNovioScoreStatusEnum.SUCCESS].includes(status)) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: true });
    }

    if (status === GenerateNovioScoreStatusEnum.FAILED) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: false });
    }

    return {
      url: url ?? '',
      status,
    };
  }

  public async getNovioScoreInvoice({
    customerId,
    customerNovioScorePlanId,
    customer,
    customerPlan,
  }: {
    customerId: number;
    customerNovioScorePlanId: number;
    customer?: Customer;
    customerPlan?: CustomerNovioScorePlan;
  }): Promise<string> {
    if (!customer) {
      customer = await CustomerService.getCustomer({ customerId });
    }

    if (!customerPlan) {
      customerPlan = (await CustomerNovioScorePlan.find(customerNovioScorePlanId)) as CustomerNovioScorePlan;
      if (!customerPlan) {
        throw new UnProcessableException('Customer novio Score Plan Not Found');
      }
    }

    if (!customerPlan.documentId) {
      const { fileName, pdfData } = await this.generateNovioScoreInvoice(customer, customerPlan);
      const invoiceDir = `${Application.appRoot}/invoice`;
      const filePath = `${invoiceDir}/${fileName}`;

      try {
        await mkdir(invoiceDir, { recursive: true });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await writeFile(filePath, pdfData as any, 'binary');
      } catch (error) {}

      return filePath;
    }

    const document = await Document.find(customerPlan.documentId);
    const pdfData = await DocumentService.getPdfBufferFromS3(
      `${Utils.NovioScoreInvoiceS3Path}${customer.code}/${document?.fileInfo?.storeName}`,
    );
    const invoiceDir = `${Application.appRoot}/invoice`;
    const filePath = `${invoiceDir}/${document?.fileInfo?.storeName}`;

    try {
      await mkdir(invoiceDir, { recursive: true });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await writeFile(filePath, pdfData as any, 'binary');
    } catch (error) {}

    return filePath;
  }

  public async generateNovioScoreInvoice(
    customer: Customer,
    customerPlan: CustomerNovioScorePlan,
  ): Promise<{ pdfData: Buffer; fileName: string }> {
    await customerPlan.load('paymentTransaction');

    let invoiceNumber = Number(customerPlan.invoiceNumber);
    if (!invoiceNumber) {
      const lastCustomerPlanWithInvoiceNumber = await CustomerNovioScorePlan.query()
        .select(CustomerNovioScorePlan.queryColumn('invoiceNumber'))
        .whereRaw(`${CustomerNovioScorePlan.queryColumn('invoiceNumber')} IS NOT NULL`)
        .orderByRaw(`${CustomerNovioScorePlan.queryColumn('invoiceNumber')} DESC`)
        .first();

      invoiceNumber = lastCustomerPlanWithInvoiceNumber?.invoiceNumber
        ? Number(lastCustomerPlanWithInvoiceNumber?.invoiceNumber) + 1
        : 1;
      await CustomerNovioScorePlan.validateUpdate(customerPlan.id, {
        invoiceNumber: invoiceNumber,
      });
    }

    const amount = customerPlan.amount.toFixed(2);
    const rate = Number(amount);
    const taxableValue = Utils.rate(customerPlan.amount);
    const cgst = Utils.cgst(rate);
    const sgst = Utils.sgst(rate);
    const igst = Utils.igst();
    const grandTotal = amount;
    const date = customerPlan.createdAt.toFormat('dd/MM/yyyy');

    const invoiceSerialNumber = Utils.getRewardInvoiceSerialNumber({
      invoiceNumber,
      rewardDate: customerPlan.createdAt,
    });

    const quantity = 1;
    const invoice: InvoiceDetails = {
      orderId: customerPlan?.paymentTransaction?.orderId,
      contactNumber: customer.mobile.mobile,
      invoiceNo: invoiceSerialNumber,
      date: date,
      quantity: quantity,
      name: customer?.fullName,
      id: customer?.code,
      planName: customerPlan?.meta?.planDetails?.name,
      rate: rate,
      amount: amount,
      taxableValue: taxableValue,
      cgst: cgst,
      sgst: sgst,
      igst: igst,
      grandTotal: grandTotal,
      sac: Utils.InvoiceSacNumber,
    };

    const fileSuffix = customerPlan?.paymentTransaction?.orderId || customerPlan?.transactionId || customerPlan.id;
    const pdfData = await CustomerService.generateInvoice(invoice);
    const fileName = `novio_score_invoice_${customerPlan.customerId}_${fileSuffix}.pdf`;
    const document = await DocumentService.uploadPdfToS3({
      customerId: customer.id,
      fileBuffer: pdfData,
      fileName,
      fileType: FileTypeEnum.INVOICE,
      productType: AirpayTransactionProductTypeEnum.NOVIO_SCORE,
      s3Location: `${Utils.NovioScoreInvoiceS3Path}${customer.code}`,
    });
    await CustomerNovioScorePlan.validateUpdate(customerPlan.id, { documentId: document.id });
    return { pdfData, fileName };
  }

  public async storePersonalInfo({
    customerId,
    fullName,
    pan,
    birthDate,
  }: {
    customerId: number;
    fullName: string;
    pan: string;
    birthDate: string;
  }): Promise<{ success: boolean }> {
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error('Customer not found');
    }

    const birthDateObj = DateTime.fromFormat(birthDate, 'yyyy-MM-dd');

    const nameParts = CustomerRegistrationService.validateAndParseFullName(fullName);

    await CustomerRegistrationService.validatePanDetail({
      customer,
      data: {
        name: fullName,
        pan,
        dob: birthDateObj.toFormat('dd/MM/yyyy'),
      },
      trackEvents: true,
      source: PanValidationFlowEnum.NOVIO_SCORE,
    });

    await Customer.validateUpdate(customer.id, {
      fullName,
      lastName: nameParts?.lastName,
      pan,
      birthDate: birthDateObj,
      panVerificationSource: PanVerificationSourceEnum.SIGNZY,
    });

    const shouldRefreshBureauReport = await BureauReportService.shouldRefreshBureauReport(customer.id);
    if (customer.bureauReportType === BureauReportTypeEnum.NTC || shouldRefreshBureauReport) {
      Event.emit('customer:fetch_bureau_report', {
        customerId: customer.id,
        isRefresh: true,
      });
    }

    return {
      success: true,
    };
  }

  public async getPdfReportDetails(
    customer: Customer,
    bureauSummary: BureauSummaryDataType,
  ): Promise<PdfReportDetailsType> {
    const shouldRegenerate = !customer.isBureauReportPdfGenerated;

    const { url, status } = await NovioScoreApiService.generatePdfReport({
      customerId: customer.id,
      mobile: customer?.mobile?.mobile,
      pdfBureauSummary: NovioScoreHelperService.generatePdfBureauSummary(bureauSummary),
      customerDetails: {
        fullName: customer.fullName,
        pan: customer.pan,
        mobile: customer?.mobile?.mobile,
      },
      regenerate: shouldRegenerate,
    });
    if ([GenerateNovioScoreStatusEnum.IN_PROGRESS, GenerateNovioScoreStatusEnum.SUCCESS].includes(status)) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: true });
    }
    if (status === GenerateNovioScoreStatusEnum.FAILED) {
      await Customer.validateUpdate(customer.id, { isBureauReportPdfGenerated: false });
    }
    return {
      url: url ?? '',
      status,
    };
  }

  public getFdUserScenario(fdAmount?: number | null): FdUserScenario {
    if (fdAmount && fdAmount >= 5000) {
      return FdUserScenario.FD_AMOUNT_5000_OR_ABOVE;
    } else if (fdAmount && fdAmount < 5000) {
      return FdUserScenario.FD_AMOUNT_BELOW_5000;
    }
    return FdUserScenario.NO_FD_USER;
  }
}
export default new NovioScoreService();
