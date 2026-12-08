import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';

export default class AlterSbmCustomerDetailsSubStatuses extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.MOBILE_NUMBER_ENTERED_REQUESTED_FOR_MOBILE_OTP,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.FD_AMOUNT_SELECTED_MOBILE_VERIFICATION_OTP_REQUESTED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.MOBILE_NUMBER_ENTERED_REQUESTED_FOR_MOBILE_OTP,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.FD_AMOUNT_SELECTED_MOBILE_VERIFICATION_OTP_REQUESTED,
      ],
    );
  }
}
