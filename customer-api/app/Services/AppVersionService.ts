import AppVersion from 'App/Models/AppVersion';
import Database from '@ioc:Adonis/Lucid/Database';
import CustomerDeviceService, { OsSupportCheckResponseType } from './CustomerDeviceService';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import UnProcessableException from 'App/Exceptions/UnProcessableException';

export interface AppVersionResponse {
  available: boolean | null;
  version: string | null;
  mandatory: boolean | null;
  os: OsSupportCheckResponseType;
}

export interface AppVersionInput {
  platform: string;
  version: string;
  sdkVersion: number;
}

class AppVersionService {
  public async validateCreate(data: Partial<ModelAttributes<AppVersion>>): Promise<InstanceType<typeof AppVersion>> {
    if (!data.version) {
      throw new UnProcessableException('Please provide version.');
    }
    const versionNumber = this.getVersionNumber(data.version);

    return AppVersion.validateCreate({ ...data, versionNumber });
  }

  public async checkUpdate(data: AppVersionInput): Promise<AppVersionResponse> {
    const osSupportDetails = CustomerDeviceService.checkOsSupport(data.sdkVersion);
    const versionNumber = this.getVersionNumber(data.version);

    const [{ mandatory, count, version }] = await AppVersion.query()
      .pojo<{ mandatory: boolean; count: number; version: string }>()
      .select(Database.raw('bool_or(mandatory) as mandatory'))
      .count('id', 'count')
      .where('versionNumber', '>', versionNumber)
      .where('platform', data.platform)
      .max('version', 'version');

    if (count === 0) {
      return {
        available: false,
        version: null,
        mandatory: false,
        os: osSupportDetails,
      };
    }

    return {
      available: true,
      version,
      mandatory: mandatory || count >= AppVersion.UPDATE_MANDATORY_SKIP_COUNT,
      os: osSupportDetails,
    };
  }

  public getVersionNumber(version: string): number {
    return version
      .split('.')
      .map((value, index) => Number.parseInt(value) * 10 ** (8 - index * 3))
      .reduce((previous, current) => previous + current);
  }
}

export default new AppVersionService();
