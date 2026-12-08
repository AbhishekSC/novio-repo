import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';
import { SftpOperationEnum, SftpStatusEnum } from 'App/Libraries/sftp/contract/enums';

export default class SftpLogs extends BaseNumberIdModel {
  public static table = 'tbl_sftp_logs';

  @column()
  public source: LenderEnum | 'GOOGLE_ADS';

  @column()
  public operation: SftpOperationEnum;

  @column()
  public localFilePath: string | null;

  @column()
  public remoteFilePath: string | null;

  @column()
  public status: SftpStatusEnum;

  @column()
  public errorMessage: string | null;

  @column()
  public fileSize: number | null;

  @column()
  public duration: number | null;

  @column()
  public meta: Record<string, unknown> | null;
}
