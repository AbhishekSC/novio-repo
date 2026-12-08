import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { AppPlatform } from 'Contracts/enums/Core';
import { SecurityCheckResponseType, SecurityCheckParametersType } from 'Contracts/types/DeviceSecurity';

export default class DeviceSecurityValidationDetail extends BaseNumberIdModel {
  public static table = 'tbl_device_security_validation_details';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public deviceId: string;

  @column()
  public deviceDetails: Record<string, unknown>;

  @column()
  public ipAddress: string;

  @column()
  public headers: Record<string, unknown>;

  @column()
  public platform: AppPlatform;

  @column()
  public securityParameters: Partial<SecurityCheckParametersType>;

  @column()
  public integrityToken: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public deviceIntegrityCheckResponse: any;

  @column()
  public isBlocked: boolean;

  @column()
  public isWarned: boolean;

  @column()
  public response: SecurityCheckResponseType;
}
