import { BaseSchema } from '@adonisjs/lucid/schema';

// Faithful port of customer-api's tbl_voucher_master_v2 — deliberately kept
// denormalized exactly as it is in the real system (4 repeated pricing-tier
// column blocks: NON_CARDED/2K/5K/10K), not split into a separate pricing
// table. Migration means moving the real schema as-is, not redesigning it.
export default class extends BaseSchema {
  protected tableName = 'tbl_voucher_master_v2';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string('id', 255).primary();
      table.string('header', 100).notNullable();
      table.string('sub_header', 100).nullable();
      table.string('brand_name', 100).notNullable();
      table.integer('denomination').notNullable();
      table.boolean('is_active').notNullable().defaultTo(true);
      table.string('partner', 100).notNullable();
      table.string('product_code', 100).notNullable();
      table.string('uat_product_code', 100).nullable();
      table.string('title', 100).notNullable();
      table.text('product_description').notNullable();

      table.float('saving_non_carded').notNullable();
      table.string('pricing_non_carded', 50).nullable();
      table.float('amount_non_carded').notNullable();
      table.float('coins_non_carded').nullable();
      table.boolean('is_active_non_carded').notNullable().defaultTo(false);

      table.float('saving2_k').notNullable();
      table.string('pricing2_k', 50).nullable();
      table.float('amount2_k').notNullable();
      table.float('coins2_k').notNullable();
      table.boolean('is_active2_k').notNullable().defaultTo(false);

      table.float('saving5_k').notNullable();
      table.string('pricing5_k', 50).nullable();
      table.float('amount5_k').notNullable();
      table.float('coins5_k').notNullable();
      table.boolean('is_active5_k').notNullable().defaultTo(false);

      table.float('saving10_k').notNullable();
      table.string('pricing10_k', 50).nullable();
      table.float('amount10_k').notNullable();
      table.float('coins10_k').notNullable();
      table.boolean('is_active10_k').notNullable().defaultTo(false);

      table.string('logo', 100).notNullable();
      table.jsonb('terms_and_conditions').notNullable();
      table.jsonb('steps').notNullable();
      table.string('group_id', 100).notNullable();
      table.string('redemption_link', 500).notNullable();
      table.integer('tax_and_charges').nullable();
      table.string('voucher_banner', 100).notNullable();
      table.string('voucher_card_banner', 100).nullable();
      table.string('category', 100).notNullable();
      table.integer('order').notNullable();
      table.float('cost_to_credilio').notNullable();
      table.integer('monthly_denomination_redemption_limit').notNullable().defaultTo(0);
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.index('brand_name');
      table.index('category');
      table.index('group_id');
      table.index('is_active');
      table.index('is_active_non_carded');
      table.index('is_active2_k');
      table.index('is_active5_k');
      table.index('is_active10_k');
      table.index('partner');
      table.index('product_code');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
