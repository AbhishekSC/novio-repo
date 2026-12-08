import { beforeSave, BelongsTo, belongsTo, column, hasOne, HasOne, ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import PaymentTransaction from './PaymentTransaction';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import Document from './Document';
import VoucherMaster from './VoucherMaster';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
import RewardsTransaction from './RewardsTransaction';
import Event from '@ioc:Adonis/Core/Event';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import RewardsService from 'App/Services/RewardsService';

export type RedemptionDetailsType = Record<string, string>;

export type CustomerRewardsMetaType = {
  responseReferenceNo?: string;
  responseOrderId?: string;
  xCorrelationId?: string;
};

export default class CustomerReward extends BaseNumberIdModel {
  public static table = 'tbl_customer_rewards';

  @column()
  public customerId: number;

  @column()
  public voucherId: string;

  @column()
  public meta: CustomerRewardsMetaType;

  @column()
  public transactionStatus: PaymentTransactionStatusEnum;

  @column()
  public startDate: DateTime;

  @column()
  public expiryDate: DateTime;

  @column()
  public remark: string;

  @column()
  public amount: number;

  @column()
  public coins: number;

  @column()
  public orderId: string;

  @column()
  public status: RewardsStatusEnum;

  @column()
  public isDeleted: boolean;

  @column()
  public isSbmCoinUsageSynced: boolean;

  @column()
  public isDcbCoinUsageSynced: boolean;

  @column()
  public transactionId: number;

  @column()
  public rewardTransactionId: number;

  @column()
  public invoiceNumber: number;

  @column()
  public redemptionDetails: RedemptionDetailsType;

  @column()
  public voucherDetails: ModelAttributes<VoucherMaster>;

  @column()
  public documentId: number;

  @hasOne(() => PaymentTransaction, { foreignKey: 'id', localKey: 'transactionId' })
  public paymentTransaction: HasOne<typeof PaymentTransaction>;

  @hasOne(() => RewardsTransaction, { foreignKey: 'id', localKey: 'rewardTransactionId' })
  public mobile: HasOne<typeof RewardsTransaction>;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @belongsTo(() => Document)
  public document: BelongsTo<typeof Document>;

  @beforeSave()
  public static async beforeSave(model: CustomerReward): Promise<void> {
    const customerBalance = await RewardsService.getCustomerRewardsBalance(model.customerId);
    if (model.status === RewardsStatusEnum.ASSIGNED) {
      const { voucherDetails } = model;
      const data = {
        brandName: voucherDetails.brandName,
        voucherValue: voucherDetails.denomination,
        discount: voucherDetails.savings,
        novioCoinsRedeemed: voucherDetails.coins,
        novioCoinsAvailableBalance: customerBalance.coins + customerBalance.promoCoins,
        amountPaid: voucherDetails.amount,
      };
      Event.emit('clevertap:novio_coins_redeemed', {
        customerId: model.customerId,
        step: CleverTapEventEnum.CT_NOVIO_COINS_REDEEMED,
        ...data,
      });
      Event.emit('mixpanel:novio_coins_redeemed', {
        customerId: model.customerId,
        step: MixPanelEventsEnum.MP_NOVIO_COINS_REDEEMED,
        ...data,
      });
    }
  }
}
