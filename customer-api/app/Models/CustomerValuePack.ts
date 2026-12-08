import { BelongsTo, HasMany, belongsTo, column, computed, hasMany } from '@ioc:Adonis/Lucid/Orm';

import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';
import { ValuePackType } from 'Contracts/types/ValuePack';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import PaymentTransaction from './PaymentTransaction';
import Customer from './Customer';
import CustomerThriweUserMapping from './CustomerThriweUserMapping';
import Document from './Document';

export default class CustomerValuePack extends BaseNumberIdModel {
  public static table = 'tbl_customer_value_packs';

  @column()
  public customerId: number;

  @column()
  public valuePackId: string;

  @column()
  public valuePack: ValuePackType;

  @column()
  public meta: Partial<{
    termsAcceptanceDate: DateTime | string;
    dashboardUrl: string;
    isComplementary: boolean;
  }>;

  @column()
  public transactionStatus: PaymentTransactionStatusEnum;

  @column()
  public startDate: DateTime;

  @column()
  public expiryDate: DateTime;

  @column()
  public remark: string;

  @column()
  public price: number;

  @column()
  public isTermsAccepted: boolean;

  @column()
  public orderId: string;

  @column()
  public isRefunded: boolean;

  @column()
  public wasSuccess: boolean;

  @column()
  public isDeleted: boolean;

  @column()
  public transactionId: number;

  @column()
  public invoiceNumber: number;

  @column()
  public retryCount: number;

  @belongsTo(() => PaymentTransaction, { foreignKey: 'transactionId' })
  public paymentTransaction: BelongsTo<typeof PaymentTransaction>;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @hasMany(() => CustomerThriweUserMapping, { foreignKey: 'customerId', localKey: 'customerId' })
  public thriweUsers: HasMany<typeof CustomerThriweUserMapping>;

  @computed()
  public get wasSuccessBefore(): boolean {
    return this.transactionStatus !== PaymentTransactionStatusEnum.SUCCESS && !!this.wasSuccess;
  }

  @column()
  public documentId: number;

  @belongsTo(() => Document)
  public document: BelongsTo<typeof Document>;
}
