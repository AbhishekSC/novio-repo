import { column } from '@ioc:Adonis/Lucid/Orm';
import { NovioScorePlanTypeEnum } from 'Contracts/enums/NovioScore';
import BaseStringIdModel from './BaseStringIdModel';

export default class NovioScorePlan extends BaseStringIdModel {
  public static table = 'tbl_novio_score_plans';

  public get disableIdGeneration(): boolean {
    return true;
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public type: NovioScorePlanTypeEnum;

  @column()
  public rate: number;

  @column()
  public minScore: number;

  @column()
  public maxScore: number;

  @column()
  public eligibleForNtc: boolean;

  @column()
  public eligibleForCardIssuedCustomer: boolean;

  @column()
  public freeMonths: number;

  @column()
  public fdAmount: number;

  @column()
  public eligibleForUpi: boolean;

  @column()
  public eligibleForNewCustomer: boolean;

  @column()
  public includesVideoReport: boolean;

  @column()
  public includesPdfReport: boolean;

  @column()
  public discountedRate: number;

  @column()
  public isPopular: boolean;

  @column()
  public isPreSelected: boolean;

  @column()
  public isActive: boolean;

  @column()
  public isLimitedTimeOffer: boolean;

  @column()
  public name: string;

  @column()
  public description: string;

  @column()
  public validity: number;

  @column()
  public ctaText: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public planDetails: Record<string, any>;
}
