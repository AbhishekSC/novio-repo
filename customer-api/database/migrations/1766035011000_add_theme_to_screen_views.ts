import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ScreenView from 'App/Models/ScreenView';

export default class AddThemeToScreenViews extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.table(ScreenView.table, (table) => {
      table.string(ScreenView.columnName('theme'), 10).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.table(ScreenView.table, (table) => {
      table.dropColumn(ScreenView.columnName('theme'));
    });
  }
}
