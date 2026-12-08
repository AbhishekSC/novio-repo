import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { SpendVoucherCodeStatusEnum } from 'Contracts/enums/SpendVoucher';
import Customer from './Customer';
import SpendVoucherMaster from './SpendVoucherMaster';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherCode extends BaseNumberIdModel {
  public static table = 'tbl_spend_voucher_codes';

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public spendVoucherMasterId: string;

  @belongsTo(() => SpendVoucherMaster, {
    foreignKey: 'spendVoucherMasterId',
  })
  public spendVoucherMaster: BelongsTo<typeof SpendVoucherMaster>;

  @column()
  public voucherCode: string;

  @column()
  public vendorName: string;

  @column.date({
    serialize: (value: DateTime) => {
      return value ? value.toFormat('yyyy-MM-dd') : value;
    },
  })
  public vendorExpiryDate: DateTime;

  @column()
  public status: SpendVoucherCodeStatusEnum;

  @column()
  public assignedCustomerId: number | null;

  @belongsTo(() => Customer, {
    foreignKey: 'assignedCustomerId',
  })
  public assignedCustomer: BelongsTo<typeof Customer>;

  @column.dateTime()
  public assignedAt: DateTime | null;
}
