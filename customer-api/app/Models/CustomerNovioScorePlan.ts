import { belongsTo, BelongsTo, column, ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import PaymentTransaction from './PaymentTransaction';
import { NovioScorePlanTypeEnum, NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';
import NovioScorePlan from './NovioScorePlan';
import Document from './Document';

export default class CustomerNovioScorePlan extends BaseNumberIdModel {
  public static table = 'tbl_customer_novio_score_plans';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public planType: NovioScorePlanTypeEnum;

  @column.dateTime()
  public startDate: DateTime;

  @column()
  public remark: string;

  @column()
  public status: NovioScorePlanStatusEnum;

  @column.dateTime()
  public endDate: DateTime;

  @column()
  public transactionId: number | null = null;

  @column()
  public amount: number;

  @column()
  public invoiceNumber: number;

  @column()
  public documentId: number;

  @column()
  public meta: {
    planDetails: ModelAttributes<NovioScorePlan>;
    hasUsedFreeMonths?: boolean;
    freeSubscriptionsUsed?: number;
    freeWindowStartDate?: string;
  };

  @belongsTo(() => PaymentTransaction, { foreignKey: 'transactionId' })
  public paymentTransaction: BelongsTo<typeof PaymentTransaction>;

  @belongsTo(() => Document)
  public document: BelongsTo<typeof Document>;
}
