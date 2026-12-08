import HarmfulApplication from 'App/Models/HarmfulApplication';
import { HarmfulApplicationActionMapping } from 'Contracts/constants/DeviceSecurity';
import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

export type HarmfulAppsValidationResponseType = {
  harmfulApplicationIds: string[];
  action: SecurityActionEnum;
  message: string;
  alert: boolean;
};

class HarmfulApplicationService {
  public async validateApps(applicationIds: string[]): Promise<HarmfulAppsValidationResponseType> {
    const harmfulApps = await HarmfulApplication.query().whereIn('applicationId', applicationIds);

    let needsToBlock = false;

    const harmfulApplicationIds = harmfulApps.map((app) => {
      if (!needsToBlock) {
        needsToBlock = app.action === SecurityActionEnum.BLOCK;
      }

      return app.applicationId;
    });

    const action = harmfulApplicationIds.length
      ? needsToBlock
        ? SecurityActionEnum.BLOCK
        : SecurityActionEnum.WARN
      : SecurityActionEnum.PASS;

    const actionDetails = HarmfulApplicationActionMapping[action];

    return {
      harmfulApplicationIds,
      ...actionDetails,
    };
  }
}

export default new HarmfulApplicationService();
