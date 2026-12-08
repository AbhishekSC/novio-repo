import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import Mobile from 'App/Models/Mobile';

export default class CreateAddIndexInTable extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `CREATE INDEX "${CustomerCreditCard.table}_customer_id_index" ON "${CustomerCreditCard.table}" ("customer_id")`,
    );
    await this.raw(
      `CREATE INDEX "${CustomerCreditCard.table}_is_verified_index" ON "${CustomerCreditCard.table}" ("is_verified")`,
    );
    await this.raw(
      `CREATE INDEX "${CustomerCreditCard.table}_is_deleted_index" ON "${CustomerCreditCard.table}" ("is_deleted")`,
    );
    await this.raw(
      `CREATE INDEX "${CustomerCreditCard.table}_meta_source_index" ON "${CustomerCreditCard.table}" (CAST(meta ->> 'source' AS VARCHAR))`,
    );

    await this.raw(`
      CREATE OR REPLACE FUNCTION extract_date_opened(jsonb)
      RETURNS date
      LANGUAGE sql
      IMMUTABLE
      AS $$
      SELECT ($1->>'dateOpened')::date;
      $$;
    `);

    await this.raw(
      `CREATE INDEX "${CustomerCreditCard.table}_meta_date_opened_index" ON "${CustomerCreditCard.table}" USING BTREE (extract_date_opened(meta))`,
    );

    await this.raw(`CREATE INDEX "${Mobile.table}_customer_id_index" ON "${Mobile.table}" ("customer_id")`);
  }

  public async down(): Promise<void> {
    await this.raw(`DROP INDEX "${CustomerCreditCard.table}_customer_id_index"`);
    await this.raw(`DROP INDEX "${CustomerCreditCard.table}_is_verified_index"`);
    await this.raw(`DROP INDEX "${CustomerCreditCard.table}_is_deleted_index"`);
    await this.raw(`DROP INDEX "${CustomerCreditCard.table}_meta_source_index"`);
    await this.raw(`DROP INDEX "${CustomerCreditCard.table}_meta_date_opened_index"`);

    await this.raw(`DROP INDEX "${Mobile.table}_customer_id_index"`);
  }
}
