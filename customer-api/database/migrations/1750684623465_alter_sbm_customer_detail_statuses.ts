import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';

export default class AlterSbmCustomerDetailStatus extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_FD_SELECTION_PENDING,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_TERMS_AND_CONDITION_PENDING,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_FD_SELECTION_PENDING,
      ],
    );
  }
}
