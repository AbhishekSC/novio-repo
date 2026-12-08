import { CustomerEmploymentTypeEnumDisplayValueMapping } from 'Contracts/enums/Customer';
import Env from '@ioc:Adonis/Core/Env';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';

export type MasterDataType = {
  employmentType: Record<string, string>[];
};

class MasterDataService {
  public async getAllMasterData(): Promise<MasterDataType> {
    return {
      employmentType: CustomerEmploymentTypeEnumDisplayValueMapping,
    };
  }

  public virtualMobileNumber(simBindingProvider?: SimBindingServiceProviderEnum): {
    simBindingProvider: SimBindingServiceProviderEnum;
    virtualMobileNumber: string;
  } {
    if (simBindingProvider === SimBindingServiceProviderEnum.KALEYRA) {
      return {
        simBindingProvider: SimBindingServiceProviderEnum.EQUENCE,
        virtualMobileNumber: Env.get('EQUENCE_VIRTUAL_MOBILE_NUMBER'),
      };
    }

    return {
      simBindingProvider: SimBindingServiceProviderEnum.KALEYRA,
      virtualMobileNumber: Env.get('KALEYRA_VIRTUAL_MOBILE_NUMBER'),
    };
  }
}

export default new MasterDataService();
