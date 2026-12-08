import { BelongsTo, belongsTo, column, hasOne, HasOne } from '@ioc:Adonis/Lucid/Orm';
import { CustomerSpendVoucherStatusEnum, SpendVoucherTypeEnum } from 'Contracts/enums/SpendVoucher';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import SpendVoucherMaster from './SpendVoucherMaster';
import SpendVoucherCode from './SpendVoucherCode';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucher extends BaseNumberIdModel {
  public static table = 'tbl_customer_spend_vouchers';

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @belongsTo(() => Customer, {
    foreignKey: 'customerId',
  })
  public customer: BelongsTo<typeof Customer>;

  @column()
  public spendVoucherMasterId: string;

  @belongsTo(() => SpendVoucherMaster, {
    foreignKey: 'spendVoucherMasterId',
  })
  public spendVoucherMaster: BelongsTo<typeof SpendVoucherMaster>;

  @column()
  public benefitCode: string;

  @column()
  public spendVoucherCodeId: number | null;

  @column()
  public isQualified: boolean;

  @column.dateTime()
  public startDate: DateTime;

  @column.dateTime()
  public endDate: DateTime;

  @column.dateTime()
  public qualifiedAt: DateTime;

  @column.date({
    serialize: (value: DateTime) => {
      return value ? value.toFormat('yyyy-MM-dd') : value;
    },
  })
  public expiryDate: DateTime;

  @column.dateTime()
  public claimedAt: DateTime | null;

  @column()
  public status: CustomerSpendVoucherStatusEnum;

  @column()
  public voucherType: SpendVoucherTypeEnum;

  @belongsTo(() => SpendVoucherCode, {
    foreignKey: 'spendVoucherCodeId',
  })
  public claimedSpendVoucherCode: BelongsTo<typeof SpendVoucherCode>;

  @hasOne(() => SpendVoucherCode, { foreignKey: 'assignedCustomerId', localKey: 'customerId' })
  public spendVoucherCode: HasOne<typeof SpendVoucherCode>;
}
