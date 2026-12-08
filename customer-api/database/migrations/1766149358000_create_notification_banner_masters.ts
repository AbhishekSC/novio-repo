import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NotificationBannerMaster from 'App/Models/NotificationBannerMaster';

export default class CreateNotificationBannerMasters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NotificationBannerMaster.table, (table) => {
      table.string(NotificationBannerMaster.columnName('id')).primary();
      table.string(NotificationBannerMaster.columnName('heading'), 50).notNullable();
      table.string(NotificationBannerMaster.columnName('subHeading'), 100);
      table.string(NotificationBannerMaster.columnName('icon'), 100);
      table.string(NotificationBannerMaster.columnName('bannerType'), 100).notNullable();
      table.jsonb(NotificationBannerMaster.columnName('action'));
      table.integer(NotificationBannerMaster.columnName('order')).notNullable();
      table.dateTime(NotificationBannerMaster.columnName('expiryDate'));
      table.boolean(NotificationBannerMaster.columnName('isActive')).index().notNullable();
      table.boolean(NotificationBannerMaster.columnName('physicalCardActivated'));
      table.integer(NotificationBannerMaster.columnName('minFdAmount'));
      table.boolean(NotificationBannerMaster.columnName('isFirstTransactionCompleted'));
      table.boolean(NotificationBannerMaster.columnName('isBillGenerated'));
      table.boolean(NotificationBannerMaster.columnName('isBillPaid'));
      table.boolean(NotificationBannerMaster.columnName('hasDpd'));
      table.dateTime(NotificationBannerMaster.columnName('createdAt')).index();
      table.dateTime(NotificationBannerMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NotificationBannerMaster.table);
  }
}
