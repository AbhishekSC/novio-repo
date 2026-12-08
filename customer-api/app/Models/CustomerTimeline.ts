import { BelongsTo, HasMany, belongsTo, column, hasMany } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RegistrationStatusEnum, TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import Comment from './Comment';
import { CustomerTimeLineMeta } from 'Contracts/types/CustomerTimeline';
import CustomerCreditCard from './CustomerCreditCard';

export default class CustomerTimeline extends BaseNumberIdModel {
  public static table = 'tbl_customer_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerRegistrationId: number | null;

  @column()
  public customerId: number | null;

  @hasMany(() => Comment, { foreignKey: 'modelId' })
  public comment: HasMany<typeof Comment>;

  @column()
  public status: RegistrationStatusEnum | TimelineStatusEnum;

  @column()
  public customerCreditCardId: number | null;

  @belongsTo(() => CustomerCreditCard)
  public customerCreditCard: BelongsTo<typeof CustomerCreditCard>;

  @column()
  public meta: Partial<CustomerTimeLineMeta>;
}
