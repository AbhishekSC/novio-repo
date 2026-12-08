import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationBannerMaster from 'App/Models/NotificationBannerMaster';

export default class AlterNotificationBannerMastersAddLenderId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NotificationBannerMaster.table, (table) => {
      table.string(NotificationBannerMaster.columnName('lenderId'), 30);
      table.boolean(NotificationBannerMaster.columnName('simBindingRequired'));
      table.string(NotificationBannerMaster.columnName('actionType'), 30);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NotificationBannerMaster.table, (table) => {
      table.dropColumn(NotificationBannerMaster.columnName('lenderId'));
      table.dropColumn(NotificationBannerMaster.columnName('simBindingRequired'));
      table.dropColumn(NotificationBannerMaster.columnName('actionType'));
    });
  }
}
