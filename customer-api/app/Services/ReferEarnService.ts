import Database from '@ioc:Adonis/Lucid/Database';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import ReferralCampaignMaster from 'App/Models/ReferralCampaignMaster';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import { DateTime } from 'luxon';
import {
  JourneyStatusEnum,
  ReferEarnComponentEnum,
  ReferEarnRecipientEnum,
  ReferEarnRecipientType,
  ReferEarnTransactionStatusEnum,
} from 'Contracts/enums/ReferEarnEnum';
import CustomerService from './CustomerService';
import { CustomerScreenEnum, NovioLenderEnum } from 'Contracts/enums/Customer';
import { AnalyticsToolsEnum, ComponentDataIdEnum } from 'Contracts/enums/ScreenView';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import ReferralHistory from 'App/Models/ReferralHistory';
import { CountType } from 'Contracts/types/Core';
import ComponentDataService from './ComponentDataService';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export type ReferEarnHistoryItem = {
  fullName: string;
  createdAt: DateTime;
  journeyStatus: JourneyStatusEnum;
  novioCoins: number | null;
  amount: number | null;
};

export type ReferEarnDetailsResponse = {
  success: boolean;
  data: {
    toReferee: number;
    cardIssueReferee: number;
    totalAmount: number;
    totalNovioCoins: number;
  };
};

export type ReferEarnHistoryResponse = {
  success: boolean;
  data: ReferEarnHistoryItem[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  meta: any;
};

export type ReferEarnViewResponse = {
  success: boolean;
  data: Record<string, unknown>[];
};

type ReferEarnSummaryType = {
  to_referee: string;
  card_issue_referee: string;
  total_amount: string;
  total_novio_coins: string;
};

class ReferEarnService {
  public readonly REFEREE_FD_AMOUNT_THRESHOLD = 5000;

  private getTieredReferrerRewards(
    tierIndex: number,
    activeCampaign: ReferralCampaignMaster | null,
  ): { cash: number; coins: number } {
    if (!activeCampaign) {
      return { cash: 0, coins: 0 };
    }

    if (tierIndex <= 1) {
      return {
        cash: Number(activeCampaign.referral1Cash || 0),
        coins: Number(activeCampaign.referral1Coins || 0),
      };
    }

    if (tierIndex === 2) {
      return {
        cash: Number(activeCampaign.referral2Cash || 0),
        coins: Number(activeCampaign.referral2Coins || 0),
      };
    }

    if (tierIndex === 3) {
      return {
        cash: Number(activeCampaign.referral3Cash || 0),
        coins: Number(activeCampaign.referral3Coins || 0),
      };
    }

    if (tierIndex === 4) {
      return {
        cash: Number(activeCampaign.referral4Cash || 0),
        coins: Number(activeCampaign.referral4Coins || 0),
      };
    }

    if (tierIndex === 5) {
      return {
        cash: Number(activeCampaign.referral5Cash || 0),
        coins: Number(activeCampaign.referral5Coins || 0),
      };
    }

    return {
      cash: Number(activeCampaign.referral6OnwardsCash || 0),
      coins: Number(activeCampaign.referral6OnwardsCoins || 0),
    };
  }

  public async isCustomerThresholdMet(lenderId: LenderEnum, customerId: number): Promise<boolean> {
    if (lenderId === LenderEnum.DCB_NOVIO) {
      const dcbCustomerDatails = await DcbCustomerDetail.findOneBy({ customerId });
      return (dcbCustomerDatails?.creditCardThreshold || 0) >= this.REFEREE_FD_AMOUNT_THRESHOLD;
    } else if (lenderId === LenderEnum.SBM) {
      const sbmCustomerDetails = await SbmCustomerDetail.findOneBy({ customerId });
      return (sbmCustomerDetails?.creditCardThreshold || 0) >= this.REFEREE_FD_AMOUNT_THRESHOLD;
    } else if (lenderId === LenderEnum.YES_NOVIO) {
      return true;
    } else if (lenderId === LenderEnum.IOB_NOVIO) {
      const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId });
      return (iobCustomerDetail?.meta?.fdAmount || 0) >= this.REFEREE_FD_AMOUNT_THRESHOLD;
    }
    //TODO: this is for yes_novio
    return false;
  }

  public async onCardIssued({
    refereeId,
    lender,
    lenderLeadId,
  }: {
    refereeId: number;
    lender: LenderEnum;
    lenderLeadId: number;
  }): Promise<void> {
    const alreadyCardIssuedCountRows = await ReferralRewardTransaction.query()
      .pojo<CountType>()
      .where(ReferralRewardTransaction.columnName('refereeId'), refereeId)
      .andWhere(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFEREE)
      .andWhere(ReferralRewardTransaction.columnName('journeyStatus'), JourneyStatusEnum.CARD_ISSUED)
      .count('* as count')
      .first();

    if (Number(alreadyCardIssuedCountRows?.count || 0) > 0) {
      return;
    }

    const startMonth = DateTime.now().startOf('month').toSQL();
    const endMonth = DateTime.now().endOf('month').toSQL();
    const [refereeTransaction, activeCampaign, isThresHoldMet] = await Promise.all([
      ReferralRewardTransaction.findOneBy({
        refereeId: refereeId,
        recipientType: ReferEarnRecipientEnum.REFEREE,
      }),
      this.getActiveCampaign(),
      this.isCustomerThresholdMet(lender, refereeId),
    ]);
    if (!refereeTransaction || !activeCampaign) {
      return;
    }
    try {
      const [referrer, referee] = await Promise.all([
        Customer.findOneBy({ id: refereeTransaction.referrerId }),
        Customer.findOneBy({ id: refereeId }),
      ]);

      const refereeCash = Number(activeCampaign?.refereeCash || 0);
      const refereeCoins = Number(activeCampaign?.refereeCoins || 0);
      const alreadyCardIssuedCountRows = await ReferralRewardTransaction.query()
        .where(ReferralRewardTransaction.columnName('referrerId'), refereeTransaction.referrerId)
        .andWhere(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFERRER)
        .andWhere(ReferralRewardTransaction.columnName('journeyStatus'), JourneyStatusEnum.CARD_ISSUED)
        .andWhereBetween(ReferralRewardTransaction.columnName('createdAt'), [startMonth, endMonth])
        .select(
          Database.raw(`SUM(CASE WHEN is_referee_thres_hold_met = true THEN 1 ELSE 0 END) as "thresholdMetCount"`),
          Database.raw(`SUM(CASE WHEN is_referee_thres_hold_met = false THEN 1 ELSE 0 END) as "thresholdNotMetCount"`),
        )
        .pojo<{ thresholdMetCount: string | number; thresholdNotMetCount: string | number }>()
        .first();

      const tierIndex = Number(alreadyCardIssuedCountRows?.thresholdMetCount || 0);
      let referrerCash;
      let referrerCoins;
      if (!isThresHoldMet) {
        referrerCash = Number(activeCampaign?.referralCashLessThanMin || 0);
        referrerCoins = Number(activeCampaign?.referralCoinsLessThanMin || 0);
      } else {
        const referrerRewards = this.getTieredReferrerRewards(tierIndex + 1, activeCampaign);
        referrerCash = referrerRewards.cash;
        referrerCoins = referrerRewards.coins;
      }

      await ReferralRewardTransaction.updateOneBy(
        {
          lenderLeadId: lenderLeadId,
          recipientType: ReferEarnRecipientEnum.REFEREE,
        },
        {
          status: ReferEarnTransactionStatusEnum.PAYOUT_PENDING,
          journeyStatus: JourneyStatusEnum.CARD_ISSUED,
          amount: refereeCash,
          novioCoin: refereeCoins,
          referralNumber: isThresHoldMet ? tierIndex + 1 : 0,
          isRefereeThresHoldMet: isThresHoldMet,
          campaignId: activeCampaign.id,
        },
      );
      await ReferralRewardTransaction.updateOneBy(
        {
          referrerId: refereeTransaction.referrerId,
          lenderLeadId: lenderLeadId,
          recipientType: ReferEarnRecipientEnum.REFERRER,
        },
        {
          status: ReferEarnTransactionStatusEnum.PAYOUT_PENDING,
          journeyStatus: JourneyStatusEnum.CARD_ISSUED,
          amount: referrerCash,
          novioCoin: referrerCoins,
          referralNumber: isThresHoldMet ? tierIndex + 1 : 0,
          isRefereeThresHoldMet: isThresHoldMet,
          campaignId: activeCampaign.id,
        },
      );
      await ReferralHistory.updateOneBy(
        {
          referrerId: refereeTransaction.referrerId,
          refereeId: refereeId,
        },
        {
          isCardIssued: true,
        },
      );

      if (referrer && referee) {
        Event.emit('clevertap:referral_success', {
          customerId: referrer.id,
          step: CleverTapEventEnum.REFERRAL_SUCCESS,
          refereeId: referee.code,
          referralNumber: isThresHoldMet ? tierIndex + 1 : 0,
          totalReferralNumber: tierIndex + Number(alreadyCardIssuedCountRows?.thresholdNotMetCount || 0) + 1,
          campaignId: activeCampaign.id,
          referralAmount: referrerCash,
          referralCoin: referrerCoins,
        });

        Event.emit('mixpanel:referral_success', {
          customerId: referrer.id,
          step: MixPanelEventsEnum.REFERRAL_SUCCESS,
          refereeId: referee.code,
          referralNumber: isThresHoldMet ? tierIndex + 1 : 0,
          totalReferralNumber: tierIndex + Number(alreadyCardIssuedCountRows?.thresholdNotMetCount || 0) + 1,
          campaignId: activeCampaign.id,
          referralAmount: referrerCash,
          referralCoin: referrerCoins,
        });
      }
    } catch (error) {
      await ReferralRewardTransaction.validateUpdate(refereeTransaction.id, {
        error: true,
        remark: error.messages || error.message || 'Error while processing card issuance',
      });
    }
  }

  public async getActiveCampaign(): Promise<ReferralCampaignMaster | null> {
    const today = DateTime.now().toISODate();
    let referralMasterCampaign = await ReferralCampaignMaster.query()
      .where(ReferralCampaignMaster.columnName('isActive'), true)
      .where(ReferralCampaignMaster.columnName('startDate'), '<=', today as string)
      .where(ReferralCampaignMaster.columnName('endDate'), '>=', today as string)
      .orderBy(ReferralCampaignMaster.columnName('startDate'), 'desc')
      .first();

    if (!referralMasterCampaign) {
      referralMasterCampaign = await ReferralCampaignMaster.query()
        .where(ReferralCampaignMaster.columnName('isActive'), true)
        .andWhere(ReferralCampaignMaster.columnName('campaignName'), 'DEFAULT')
        .first();
    }

    return referralMasterCampaign;
  }

  public async getReferralCode(customer: Customer): Promise<string> {
    if (!customer.referralCode) {
      let referralCode = Utils.uniqueString(10);
      const existingCustomerWithReferralCode = await Customer.findOneBy({ referralCode });
      if (existingCustomerWithReferralCode) {
        referralCode = Utils.uniqueString(10);
      }
      await Customer.validateUpdate(customer.id, {
        referralCode: referralCode,
      });
      return referralCode;
    }
    return customer.referralCode;
  }

  private async getOrCreateReferDeeplink(customer: Customer): Promise<Record<string, unknown>> {
    const referralCode = await this.getReferralCode(customer);
    const deeplink = Utils.isProduction()
      ? `https://get.novio.in/j84P?af_xp=referral&pid=User_invite&c=novio_refer_and_earn_02042026&af_dp=novio%3A%2F%2F&deep_link_value=https%3A%2F%2Fapp.novio.in%2Frefer%3FreferralCode%3D${referralCode}`
      : `https://dev-get.novio.in/dwfK?af_xp=referral&pid=User_invite&c=d11_novio_refer_and_earn&deep_link_value=https%3A%2F%2Fapp.novio.in%2Frefer%3FreferralCode%3D${referralCode}&af_dp=novio%3A%2F%2F`;

    const data = {
      images: ['https://cdn.novio.in/static/images/refer-earn-share-banner-novio-1775455801.jpg'],
      link: `${deeplink}`,
      shortMessage: `₹250 + 250 coins when you get novio Credit Cards! 🎁<br><br>I'm using novio - it has been a real find with Lifetime Free + Rewards on UPI + ₹23,000 worth benefits* on FD backed Credit Card!<br><br>🍿 Buy 1 Get 1 FREE movie ticket* on BookMyShow<br>📦 Up to ₹1,000 OFF* on Amazon<br>🍎₹150 OFF* on Zepto & ₹100 OFF* on Swiggy<br>💰 Earn up to 7% interest on your FD <br>🎁 Build 750+ Credit Score easily - no credit score, no income proof needed<br><br>Try it 👇<br>${deeplink}`,
    };
    return data;
  }

  private async getLatestReferralHistory(referrerId: number, limit = 2): Promise<ReferEarnHistoryItem[]> {
    return ReferralRewardTransaction.query()
      .where(ReferralRewardTransaction.columnName('referrerId'), referrerId)
      .where(
        ReferralRewardTransaction.columnName('recipientType'),
        ReferEarnRecipientEnum.REFERRER as ReferEarnRecipientType,
      )
      .join(Customer.table, Customer.queryColumn('id'), ReferralRewardTransaction.queryColumn('refereeId'))
      .select(
        Customer.queryColumn('fullName'),
        ReferralRewardTransaction.queryColumn('createdAt'),
        ReferralRewardTransaction.queryColumn('journeyStatus'),
        Database.raw(`CASE 
        WHEN ${ReferralRewardTransaction.queryColumn('status')} = 'SUCCESS' 
        THEN ${ReferralRewardTransaction.queryColumn('amount')} 
        ELSE NULL END as amount`),
        Database.raw(`CASE 
        WHEN ${ReferralRewardTransaction.queryColumn('status')} = 'SUCCESS' 
        THEN ${ReferralRewardTransaction.queryColumn('novioCoin')} 
        ELSE NULL END as "novioCoin"`),
        ReferralRewardTransaction.queryColumn('status'),
      )
      .orderBy(ReferralRewardTransaction.queryColumn('createdAt'), 'desc')
      .limit(limit)
      .pojo<ReferEarnHistoryItem>();
  }

  public async getReferEarnDetails(authUser: Mobile): Promise<ReferEarnDetailsResponse> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const summary = await ReferralRewardTransaction.query()
      .where(ReferralRewardTransaction.columnName('referrerId'), customer.id)
      .select(
        Database.raw(`COUNT(DISTINCT CASE WHEN recipient_type = ? THEN referee_id END) as to_referee`, [
          ReferEarnRecipientEnum.REFEREE,
        ]),

        Database.raw(`COUNT(DISTINCT CASE WHEN journey_status = ? THEN referee_id END) as card_issue_referee`, [
          JourneyStatusEnum.CARD_ISSUED,
        ]),
        Database.raw(
          `COALESCE(SUM(
        CASE 
          WHEN recipient_type = ? AND status = ? 
          THEN amount 
        END
      ), 0) as total_amount`,
          [ReferEarnRecipientEnum.REFERRER, ReferEarnTransactionStatusEnum.SUCCESS],
        ),
        Database.raw(
          `COALESCE(SUM(
        CASE 
          WHEN recipient_type = ? AND status = ? 
          THEN novio_coin 
        END
      ), 0) as total_novio_coins`,
          [ReferEarnRecipientEnum.REFERRER, ReferEarnTransactionStatusEnum.SUCCESS],
        ),
      )
      .pojo<ReferEarnSummaryType>()
      .first();

    return {
      success: true,
      data: {
        toReferee: Number(summary?.to_referee || 0),
        cardIssueReferee: Number(summary?.card_issue_referee || 0),
        totalAmount: Number(summary?.total_amount || 0),
        totalNovioCoins: Number(summary?.total_novio_coins || 0),
      },
    };
  }

  public async getReferEarnHistoryList(
    authUser: Mobile,
    page: number,
    limit: number,
  ): Promise<ReferEarnHistoryResponse> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const history = await ReferralRewardTransaction.query()
      .where(ReferralRewardTransaction.columnName('referrerId'), customer.id)
      .where(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFERRER)
      .join(Customer.table, Customer.queryColumn('id'), ReferralRewardTransaction.queryColumn('refereeId'))
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerDetail.queryColumn('id'),
        ReferralRewardTransaction.queryColumn('lenderLeadId'),
      )
      .leftJoin(
        YesBankCustomerDetail.table,
        YesBankCustomerDetail.queryColumn('id'),
        ReferralRewardTransaction.queryColumn('lenderLeadId'),
      )
      .leftJoin(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('id'),
        ReferralRewardTransaction.queryColumn('lenderLeadId'),
      )
      .pojo<ReferEarnHistoryItem>()
      .select(
        Customer.queryColumn('fullName'),
        Database.raw(`
          CASE
            WHEN ${ReferralRewardTransaction.queryColumn('lenderId')} = '${NovioLenderEnum.SBM}'
              AND ${SbmCustomerDetail.queryColumn('cardIssuedDate')} IS NOT NULL
            THEN ${SbmCustomerDetail.queryColumn('cardIssuedDate')}
            WHEN ${ReferralRewardTransaction.queryColumn('lenderId')} = '${NovioLenderEnum.YES}'
              AND ${YesBankCustomerDetail.queryColumn('cardIssuedDate')} IS NOT NULL
            THEN ${YesBankCustomerDetail.queryColumn('cardIssuedDate')}
            WHEN ${ReferralRewardTransaction.queryColumn('lenderId')} = '${NovioLenderEnum.DCB}'
              AND ${DcbCustomerDetail.queryColumn('cardIssuedDate')} IS NOT NULL
            THEN ${DcbCustomerDetail.queryColumn('cardIssuedDate')}   
            ELSE ${ReferralRewardTransaction.queryColumn('createdAt')}
          END AS "createdAt"
        `),
        ReferralRewardTransaction.queryColumn('journeyStatus'),
        Database.raw(`CASE 
        WHEN ${ReferralRewardTransaction.queryColumn('status')} = 'SUCCESS' 
        THEN ${ReferralRewardTransaction.queryColumn('amount')} 
        ELSE NULL END as amount`),
        Database.raw(`CASE 
        WHEN ${ReferralRewardTransaction.queryColumn('status')} = 'SUCCESS' 
        THEN ${ReferralRewardTransaction.queryColumn('novioCoin')} 
        ELSE NULL END as "novioCoin"`),
        ReferralRewardTransaction.queryColumn('status'),
      )
      .orderBy(ReferralRewardTransaction.queryColumn('createdAt'), 'desc')
      .paginate(page, limit);

    return {
      success: true,
      data: history.all(),
      meta: history.getMeta(),
    };
  }

  private getCustomerUpiActiveStatus(customer: Customer): boolean {
    return Boolean(customer?.oliveUpiVpa);
  }

  public async getReferEarnView(authUser: Mobile): Promise<ReferEarnViewResponse> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const [campaign, preview] = await Promise.all([
      this.getActiveCampaign(),
      this.getLatestReferralHistory(customer.id, 2),
    ]);

    const messages = await this.getOrCreateReferDeeplink(customer);
    const isUpiActive = this.getCustomerUpiActiveStatus(customer);

    const referEarnFaqIds = [
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_1,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_2,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_3,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_4,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_5,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_6,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_7,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_8,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_9,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_10,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_11,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_12,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_13,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_14,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_15,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_16,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_17,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_18,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_19,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_20,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_21,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_22,
      ComponentDataIdEnum.FAQ_REFER_AND_EARN_QUESTION_23,
    ];

    const referEarnFaqs = await ComponentDataService.getComponentsDataByIds(referEarnFaqIds);

    const components: Record<string, unknown>[] = [
      {
        type: ReferEarnComponentEnum.REFERRER_BENEFIT_SECTION,
        order: 1,
        data: {
          image: campaign?.referrerHeaderBanner,
        },
      },
      {
        type: ReferEarnComponentEnum.REFEREE_BENEFIT_SECTION,
        order: 2,
        data: {
          image: campaign?.refereeHeaderBanner,
        },
      },
      {
        type: ReferEarnComponentEnum.REFER_SHARE_INVITE_BUTTON,
        order: 3,
        data: {
          title: 'Share Invite Link',
          messages,
          isUpiActive: isUpiActive,
          action: {
            target: 'INAPP',
            event: {
              analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
              eventName: 'button_clicked',
              target: 'INAPP',
              screen: CustomerScreenEnum.REFER_EARN_BOTTOM_SHEET,
              eventProperties: {
                buttonName: 'SHARE_INVITE_LINK',
                screenName: CustomerScreenEnum.REFER_EARN_LANDING_SCREEN,
              },
            },
          },
        },
      },
      {
        type: ReferEarnComponentEnum.REFERRAL_BENEFIT_LIST,
        order: 4,
        data: {
          title: 'New slab effective for September 2026',
          cashIcon: 'https://cdn.novio.in/static/images/refer-amount-icon-2026-03-23.png',
          coinIcon: 'https://cdn.novio.in/static/images/novio-coins-icon-2026-03-23.png',
          items: [
            {
              label: '1 Referral',
              order: 1,
              cash: Number(campaign?.referral1Cash || 0),
              coins: Number(campaign?.referral1Coins || 0),
            },
            {
              label: '2 Referrals',
              order: 2,
              cash: Number(campaign?.referral1Cash || 0) + Number(campaign?.referral2Cash || 0),
              coins: Number(campaign?.referral1Coins || 0) + Number(campaign?.referral2Coins || 0),
            },
            {
              label: '3 Referrals',
              order: 3,
              cash:
                Number(campaign?.referral1Cash || 0) +
                Number(campaign?.referral2Cash || 0) +
                Number(campaign?.referral3Cash || 0),
              coins:
                Number(campaign?.referral1Coins || 0) +
                Number(campaign?.referral2Coins || 0) +
                Number(campaign?.referral3Coins || 0),
            },
            {
              label: 'On each extra referral',
              order: 4,
              cash: Number(campaign?.referral6OnwardsCash || 0),
              coins: Number(campaign?.referral6OnwardsCoins || 0),
            },
          ],
        },
      },
      {
        type: ReferEarnComponentEnum.REFER_TNC,
        order: 5,
        data: {
          image: 'https://cdn.credilio.in/banner/frame-2147230768-q3rlz.png',
        },
      },
      {
        type: ReferEarnComponentEnum.PRIMARY_BANNER,
        order: 6,
        data: {
          height: 12,
          width: 8,
          dotIndicator: false,
          autoScroll: false,
          gapLeft: 16,
          gapRight: 16,
          items: [
            {
              image: 'https://cdn.credilio.in/banner/novio-referral-rewards-yhn7q.png',
              order: 1,
            },
          ],
        },
      },
      {
        type: ReferEarnComponentEnum.REFER_HOW_IT_WORKS,
        order: 7,
        data: {
          title: 'See how it works',
          items: [
            {
              shareIcon: 'https://cdn.novio.in/static/images/share-icon-2026-03-23.png',
              title: 'Share your personalised link',
              subTitle: 'To anyone above 18 years age',
              order: 1,
            },
            {
              cardIcon: 'https://cdn.novio.in/static/images/novio-card-icon-2026-03-23.png',
              title: 'Your friend gets novio credit card',
              subTitle: 'Friend signs up using your personalised link',
              order: 2,
            },
            {
              cashAndCoinsIcon: 'https://cdn.novio.in/static/images/cash-and-coins-icon-2026-03-23.png',
              title: 'Get Cash + novio coins',
              subTitle: 'Sign up on novio UPI within 30 days of referral to receive cash in your bank account.',
              order: 3,
              data: {
                title: 'Register now',
                action: {
                  screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
                  target: 'INAPP',
                  title: 'Register now',
                  event: {
                    analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
                    eventName: 'button_clicked',
                    eventProperties: {
                      buttonName: 'REGISTER_NOW_FOR_UPI',
                      screenName: CustomerScreenEnum.REFER_EARN_LANDING_SCREEN,
                    },
                  },
                },
              },
            },
          ],
        },
      },
      {
        type: ReferEarnComponentEnum.REFER_AND_EARN_FAQ,
        order: 9,
        data: {
          title: 'Frequently Asked Questions',
          items: referEarnFaqs,
        },
      },
    ];
    if (preview.length <= 0) {
      components.push({
        type: ReferEarnComponentEnum.REFER_NOW,
        order: 8,
        data: {
          title: "You still haven't started referring!",
          messages,
          isUpiActive: isUpiActive,
          action: {
            target: 'INAPP',
            screen: CustomerScreenEnum.REFER_EARN_BOTTOM_SHEET,
            title: 'Refer Now',
            event: {
              analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
              eventName: 'button_clicked',
              eventProperties: {
                buttonName: 'REFER_NOW',
                screenName: CustomerScreenEnum.REFER_EARN_LANDING_SCREEN,
              },
            },
          },
        },
      });
    }
    if (preview.length > 0) {
      components.push({
        type: ReferEarnComponentEnum.REFER_REFERRAL_HISTORY,
        order: 8,
        data: {
          title: 'Referral History',
          items: preview,
          action: {
            target: 'INAPP',
            screen: CustomerScreenEnum.REFER_EARN_HISTORY_SCREEN,
            title: 'View Details',
            event: {
              analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
              eventName: 'button_clicked',
              eventProperties: {
                buttonName: 'VIEW_DETAILS_REFERRAL_HISTORY',
                screenName: CustomerScreenEnum.REFER_EARN_LANDING_SCREEN,
              },
            },
          },
        },
      });
    }

    return {
      success: true,
      data: components,
    };
  }

  public async handleJourneyStarted(
    customerId: number,
    lenderId: NovioLenderEnum,
    lenderLeadId: number,
  ): Promise<void> {
    const referee = await Customer.find(customerId);
    if (!referee?.referrerCode) {
      return;
    }

    const referrer = await Customer.findOneBy({ referralCode: referee.referrerCode });
    if (!referrer || referrer.id === referee.id) {
      return;
    }

    const referralHistory = await ReferralHistory.findOneBy({
      referrerId: referrer.id,
      refereeId: referee.id,
    });

    if (!referralHistory) {
      return;
    }

    const existingTransactions = await ReferralRewardTransaction.findOneBy({
      refereeId: referee.id,
      recipientType: ReferEarnRecipientEnum.REFEREE,
    });

    if (
      existingTransactions &&
      existingTransactions.lenderId === lenderId &&
      existingTransactions.status !== ReferEarnTransactionStatusEnum.EXPIRED
    ) {
      return;
    }

    await Database.transaction(async (trx) => {
      await ReferralRewardTransaction.create(
        {
          referrerId: referrer.id,
          refereeId: referee.id,
          recipientType: ReferEarnRecipientEnum.REFEREE,
          status: ReferEarnTransactionStatusEnum.IN_PROCESS,
          journeyStatus: JourneyStatusEnum.STARTED,
          remark: `${lenderId} journey started`,
          referralHistoryId: referralHistory?.id ?? null,
          lenderId,
          lenderLeadId,
        },
        { client: trx },
      );

      await ReferralRewardTransaction.create(
        {
          referrerId: referrer.id,
          refereeId: referee.id,
          recipientType: ReferEarnRecipientEnum.REFERRER,
          status: ReferEarnTransactionStatusEnum.IN_PROCESS,
          journeyStatus: JourneyStatusEnum.STARTED,
          remark: `${lenderId} journey started`,
          referralHistoryId: referralHistory?.id ?? null,
          lenderId,
          lenderLeadId,
        },
        { client: trx },
      );
    });

    await ReferralHistory.validateUpdate(referralHistory.id, {
      isJourneyStarted: true,
    });
  }

  public async expireReferral(customerId: number, lenderId: NovioLenderEnum, lenderLeadId: number): Promise<void> {
    const customer = await Customer.find(customerId);
    if (!customer || !customer.referrerCode) {
      return;
    }

    const referrer = await Customer.findOneBy({ referralCode: customer.referrerCode });
    if (!referrer) {
      return;
    }

    await Database.transaction(async (trx) => {
      await ReferralRewardTransaction.query({ client: trx })
        .where({ refereeId: customerId, referrerId: referrer.id, lenderId, lenderLeadId })
        .update({ status: ReferEarnTransactionStatusEnum.EXPIRED, journeyStatus: JourneyStatusEnum.EXPIRED });

      await Customer.query({ client: trx }).where({ id: customer.id }).update({
        referrerCode: null,
      });
    });
  }
}

export default new ReferEarnService();
