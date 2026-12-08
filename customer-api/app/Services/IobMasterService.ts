import IobPincodeMaster from 'App/Models/IobPincodeMaster';
import { IobPincodeMasterDataType } from 'Contracts/types/Iob';

class IobMasterService {
  public async getPincodeData(pincode: string): Promise<IobPincodeMasterDataType | null> {
    const record = await IobPincodeMaster.query().where({ pincode }).first();
    if (!record) {
      return null;
    }
    return {
      pincode: record.pincode,
      description: record.description,
      city: record.city,
      state: record.state,
      shortState: record.shortState,
      iobCityCode: record.iobCityCode,
      iobStateCode: record.iobStateCode,
    };
  }

  public async getIobCityCode(pincode: string): Promise<string | null> {
    const record = await IobPincodeMaster.query().where({ pincode }).first();
    return record?.iobCityCode || null;
  }

  public async getIobStateCode(pincode: string): Promise<string | null> {
    const record = await IobPincodeMaster.query().where({ pincode }).first();
    return record?.iobStateCode || null;
  }
}

export default new IobMasterService();
