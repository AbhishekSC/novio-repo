import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class SbmCustomerDetailJourneyTypeUpdate extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `UPDATE ${SbmCustomerDetail.table} SET journey_type = '${SpenseJourneyTypeEnum.APP}' WHERE journey_type IS NULL`,
    );
  }
}
