import LenderMaster from 'App/Models/LenderMaster';
import { IobLenderMasterDataType } from 'Contracts/types/Iob';
import { IobEmploymentTypeEnum } from 'Contracts/enums/Iob';
import { LenderMasterTypeEnum } from 'Contracts/enums/LenderMaster';
import Utils from 'App/Utils/Utils';

class LenderMasterService {
  public async getAllGroupedByType(appVersion?: string): Promise<Record<string, IobLenderMasterDataType[]>> {
    const lenderMasters = await LenderMaster.query().orderBy('type', 'asc').orderBy('order', 'asc');

    const grouped: Record<string, IobLenderMasterDataType[]> = {};

    const shouldHideStudentEmploymentStatus = !Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2,
    );

    for (const lm of lenderMasters) {
      if (
        lm.type === LenderMasterTypeEnum.EMPLOYMENT_STATUS &&
        lm.value === IobEmploymentTypeEnum.STUDENT &&
        shouldHideStudentEmploymentStatus
      ) {
        continue;
      }

      if (!grouped[lm.type]) {
        grouped[lm.type] = [];
      }

      grouped[lm.type].push({
        name: lm.name,
        value: lm.value,
      });
    }

    return grouped;
  }

  public async getByType(type: string, appVersion?: string): Promise<IobLenderMasterDataType[]> {
    const lenderMasters = await LenderMaster.query().where('type', type).orderBy('order', 'asc');
    if (
      type === LenderMasterTypeEnum.EMPLOYMENT_STATUS &&
      !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2)
    ) {
      return lenderMasters
        .filter((lm) => lm.value !== IobEmploymentTypeEnum.STUDENT)
        .map((lm) => ({
          name: lm.name,
          value: lm.value,
        }));
    }

    return lenderMasters.map((lm) => ({
      name: lm.name,
      value: lm.value,
    }));
  }
}

export default new LenderMasterService();
