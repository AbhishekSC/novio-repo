import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CreditCardMasterType } from 'Contracts/types/CreditCard';
import { column } from '@ioc:Adonis/Lucid/Orm';

export type YesEligibilityCheckResponseType = {
  creditCard: {
    data: CreditCardMasterType[];
    noOfCards: number;
  };
};
export default class YesEligibilityCheckQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_yes_eligibility_check_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public response: YesEligibilityCheckResponseType | null;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;
}
