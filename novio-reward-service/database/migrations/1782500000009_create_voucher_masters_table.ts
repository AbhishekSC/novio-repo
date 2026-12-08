import { BaseSchema } from '@adonisjs/lucid/schema';

// Faithful port of customer-api's tbl_voucher_masters (VoucherMaster, "V1")
// — still live in production (app-version-gated, not actually frozen/legacy
// despite an earlier design note calling it that). Exact column-for-column
// match, no normalization.
export default class extends BaseSchema {
  protected tableName = 'tbl_voucher_masters';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string('id', 255).primary();
      table.string('header', 255).notNullable();
      table.string('sub_header', 255).nullable();
      table.string('brand_name', 255).notNullable();
      table.integer('denomination').notNullable();
      table.boolean('is_active').notNullable();
      table.string('partner', 255).notNullable();
      table.string('product_code', 255).notNullable();
      table.string('uat_product_code', 255).nullable();
      table.string('title', 255).notNullable();
      table.text('product_description').notNullable();
      table.integer('coins').notNullable();
      table.integer('amount').notNullable();
      table.double('savings').notNullable();
      table.string('logo', 255).notNullable();
      table.jsonb('terms_and_conditions').notNullable();
      table.jsonb('steps').notNullable();
      table.string('group_id', 255).notNullable();
      table.string('redemption_link', 500).notNullable();
      table.integer('tax_and_charges').nullable();
      table.string('voucher_banner', 255).notNullable();
      table.string('category', 255).notNullable();
      table.integer('order').notNullable();
      table.float('cost_to_credilio').notNullable();
      table.integer('monthly_denomination_redemption_limit').defaultTo(0);
      table.string('voucher_card_banner', 100).nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.index('amount');
      table.index('brand_name');
      table.index('category');
      table.index('coins');
      table.index('is_active');
      table.index('group_id');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
