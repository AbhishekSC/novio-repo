import MasterDataService, { MasterDataType } from 'App/Services/MasterDataService';

export default class MasterDataController {
  public async getAllMasterData(): Promise<MasterDataType> {
    return MasterDataService.getAllMasterData();
  }
}
