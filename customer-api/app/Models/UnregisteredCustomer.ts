import { beforeCreate, column } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';

export default class UnregisteredCustomer extends BaseNumberIdModel {
  public static table = 'tbl_unregistered_customers';

  @column()
  public mobile: number;

  @column()
  public code: string;

  @column()
  public rblNovioLeadStatus: string;

  @beforeCreate()
  public static async generateCode(model: UnregisteredCustomer): Promise<void> {
    const prefix = 'N';
    model.code = `${prefix}${Utils.numberNanoId(9)}`;
    const checkCode = await Customer.findOneBy({ code: model.code });
    if (checkCode) {
      model.code = `${prefix}${Utils.numberNanoId(9)}`;
      const checkCodeTwo = await Customer.findOneBy({ code: model.code });
      if (checkCodeTwo) {
        model.code = `${prefix}${Utils.numberNanoId(9)}`;
      }
    }
  }

  @column()
  public meta: { showUpi?: 'true' | 'false'; showOnArrival?: 'true' | 'false' };
}
