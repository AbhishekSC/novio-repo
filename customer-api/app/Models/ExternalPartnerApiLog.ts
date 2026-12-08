import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';
import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';

export default class ExternalPartnerApiLog extends BaseNumberIdModel {
  public static table = 'tbl_external_partner_api_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public partnerName: ExternalPartnerNameEnum;

  @column()
  public apiName: MtuzoStepEnum | ThriweStepEnum;

  @column()
  public benefitGroupId: string;

  @column()
  public brandCode: string;

  @column()
  public offerCode: string;

  @column()
  public outletCode: string;

  @column()
  public customerCode: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public currentResponse: Record<string, any>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public previousResponse: Record<string, any>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public error: Record<string, any>;
}
