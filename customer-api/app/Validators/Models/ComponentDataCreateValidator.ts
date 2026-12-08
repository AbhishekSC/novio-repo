import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum, DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { LenderEnum } from 'Contracts/enums/Lender';
import { HomePageApplicationTypeEnum } from 'Contracts/enums/NovioCards';
import { AnalyticsToolsEnum, AppThemeEnum, ComponentDataIdEnum } from 'Contracts/enums/ScreenView';

export default class ComponentDataCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.enum(Object.values(ComponentDataIdEnum)),
    isActive: schema.boolean(),
    values: schema.object().members({
      height: schema.number.optional(),
      highlightText: schema.string.optional(),
      divider: schema.object.optional().anyMembers(),
      subTitle: schema.string.optional(),
      width: schema.number.optional(),
      customerName: schema.string.optional(),
      cardNumber: schema.string.optional(),
      subHeading: schema.string.optional(),
      balance: schema.string.optional(),
      startDate: schema.string.optional(),
      endDate: schema.string.optional(),
      image: schema.string.optional(),
      asset: schema.string.optional(),
      bgImage: schema.string.optional(),
      video: schema.string.optional(),
      icon: schema.string.optional(),
      onScrollIcon: schema.string.optional(),
      title: schema.string.optional(),
      theme: schema.enum.optional(Object.values(AppThemeEnum)),
      heading: schema.string.optional(),
      applicationType: schema.enum.optional(Object.values(HomePageApplicationTypeEnum)),
      isComingSoon: schema.boolean.optional(),
      description: schema.string.optional(),
      highlightedWords: schema.array.optional().members(
        schema.object.optional().members({
          text: schema.string.optional(),
          color: schema.string.optional(),
        }),
      ),
      titleHighlightedWords: schema.array.optional().members(
        schema.object.optional().members({
          text: schema.string.optional(),
          color: schema.string.optional(),
        }),
      ),
      descriptionHighlightedWords: schema.array.optional().members(
        schema.object.optional().members({
          text: schema.string.optional(),
          color: schema.string.optional(),
        }),
      ),
      currentStep: schema.string.optional(),
      nextStep: schema.string.optional(),
      progress: schema.string.optional(),
      activeIcon: schema.string.optional(),
      inactiveIcon: schema.string.optional(),
      darkActiveIcon: schema.string.optional(),
      darkInactiveIcon: schema.string.optional(),
      bureauScore: schema.string.optional(),
      appBarColor: schema.string.optional(),
      appBarTextColor: schema.string.optional(),
      rewardsCount: schema.string.optional(),
      customerMobile: schema.string.optional(),
      totalCoins: schema.string.optional(),
      maxTarget: schema.string.optional(),
      earnedCoins: schema.string.optional(),
      earnedCoinTitle: schema.string.optional(),
      promotionalCoinTitle: schema.string.optional(),
      totalBalanceTitle: schema.string.optional(),
      promotionalCoins: schema.string.optional(),
      expiryText: schema.string.optional(),
      expiryCoins: schema.string.optional(),
      earnedCoinIcon: schema.string.optional(),
      promotionalCoinIcon: schema.string.optional(),
      milestones: schema.array.optional().members(
        schema.object().members({
          target: schema.string(),
          reward: schema.string(),
          isBonusGranted: schema.boolean(),
          order: schema.number(),
        }),
      ),
      vpa: schema.string.optional(),
      vpaURI: schema.string.optional(),
      fullName: schema.string.optional(),
      bureauAgeToCheck: schema.number.optional(),
      activeAccountsToCheck: schema.number.optional(),
      creditUtilizationToCheck: schema.number.optional(),
      onTimePaymentPercentageToCheck: schema.number.optional(),
      bureauScoreToCheck: schema.number.optional(),
      index: schema.string.optional(),
      customerLocation: schema.string.optional(),
      customerComment: schema.string.optional(),
      customerRating: schema.string.optional(),
      tag: schema.object.optional().members({
        text: schema.string.optional(),
        bgColor: schema.string.optional(),
        fontColor: schema.string.optional(),
      }),
      webViewUrl: schema.string.optional(),
      iconEmbeddedText: schema.string.optional(),
      meta: schema.object.optional().anyMembers(),
      embeddedIcon: schema.string.optional(),
      minValue: schema.string.optional(),
      maxValue: schema.string.optional(),
      color: schema.string.optional(),
      customerCreditScorePlan: schema.string.optional(),
      boldWords: schema.array.optional().members(
        schema.object.optional().members({
          text: schema.string.optional(),
          key: schema.string.optional(),
        }),
      ),
      header: schema.object.optional().members({
        text: schema.string.optional(),
        color: schema.string.optional(),
      }),
      subHeader: schema.object.optional().members({
        text: schema.string.optional(),
        color: schema.string.optional(),
      }),
      bullets: schema.object.optional().members({
        list: schema.array.optional().members(schema.string()),
      }),
      step: schema.number.optional(),
      action: schema.object.optional().members({
        target: schema.string.optional(),
        targetUrl: schema.string.optional(),
        headerIcon: schema.string.optional(),
        header: schema.string.optional(),
        description: schema.string.optional(),
        subHeader: schema.string.optional(),
        points: schema.array.optional().members(schema.string.optional()),
        title: schema.string.optional(),
        screen: schema.enum.optional([...Object.values(CustomerScreenEnum), ...Object.values(RegistrationScreenEnum)]),
        mode: schema.string.optional(),
        type: schema.string.optional(),
        mobile: schema.string.optional(),
        data: schema.array.optional().anyMembers(),
        event: schema.object.optional().members({
          eventName: schema.string.optional(),
          analyticsTools: schema.array.optional().members(schema.enum(Object.values(AnalyticsToolsEnum))),
          eventProperties: schema.object.optional().members({
            buttonName: schema.string.optional(),
            bannerName: schema.string.optional(),
            coinCount: schema.number.optional(),
            categoryName: schema.string.optional(),
            bannerOrder: schema.number.optional(),
            videoOrder: schema.number.optional(),
            productName: schema.string.optional(),
            lenderName: schema.string.optional(),
            productType: schema.string.optional(),
            creditCardJourneyType: schema.string.optional(),
            nextScreen: schema.string.optional(),
            screenName: schema.string.optional(),
          }),
        }),
        bottomSheetContent: schema.object.optional().anyMembers(),
        canPop: schema.boolean.optional(),
        nextScreen: schema.string.optional(),
        nextScreenTarget: schema.string.optional(),
        cardType: schema.string.optional(),
        discoveryScreenSelectedLender: schema.enum.optional([
          ...Object.values(LenderEnum),
          ...Object.values(DiscoveryScreenSelectedLenderEnum),
        ]),
      }),
      cardDetails: schema.array.optional().members(
        schema.object().members({
          cardId: schema.string.optional(),
          cardName: schema.string.optional(),
          lender: schema.string.optional(),
          image: schema.string.optional(),
          logo: schema.string.optional(),
          defaultSelected: schema.boolean.optional(),
          bgColor: schema.string.optional(),
        }),
      ),
      statusColor: schema.string.optional(),
      steps: schema.array.optional().members(
        schema.object().members({
          line1: schema.string.optional(),
          line2: schema.string.optional(),
          timer: schema.string.optional(),
          // Booking transaction status screen step fields
          label: schema.string.optional(),
          state: schema.string.optional(),
          color: schema.string.optional(),
          description: schema.string.nullableAndOptional(),
        }),
      ),
      footer: schema.object.optional().members({
        message: schema.string.optional(),
        subMessage: schema.string.optional(),
      }),
      primaryButton: schema.object.optional().members({
        label: schema.string.optional(),
        action: schema.string.optional(),
      }),
      errorMessage: schema.string.nullableAndOptional(),
      bgGradient: schema.string.optional(),
      fontColor: schema.string.optional(),
      bgColor: schema.string.optional(),
      categories: schema.array.optional().anyMembers(),
      glassEffect: schema.boolean.optional(),
      discount: schema.string.optional(),
      earning: schema.string.optional(),
      sections: schema.array.optional().anyMembers(),
      mainText: schema.object.optional().members({
        textAlign: schema.string.optional(),
        softWrap: schema.boolean.optional(),
        maxLines: schema.number.optional(),
        items: schema.array.optional().members(
          schema.object().members({
            text: schema.string.optional(),
            style: schema.object.optional().members({
              fontSize: schema.number.optional(),
              fontWeight: schema.string.optional(),
              color: schema.string.optional(),
            }),
          }),
        ),
      }),
      subText: schema.object.optional().members({
        items: schema.array.optional().members(
          schema.object().members({
            text: schema.string.optional(),
            style: schema.object.optional().members({
              fontSize: schema.number.optional(),
              fontWeight: schema.string.optional(),
              color: schema.string.optional(),
            }),
          }),
        ),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Id is required',
    'id.enum': 'Id must be a valid enum',
    'isActive.required': 'Please specify that the data is active or not',
    'values.required': 'Values are required',
    'values.action.screen.enum': 'Please enter a valid screen value',
    'values.theme.enum': 'Please enter a valid theme value',
  };
}
