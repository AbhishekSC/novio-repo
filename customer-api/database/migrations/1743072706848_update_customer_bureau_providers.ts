import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import { BureauProviderEnum } from 'Contracts/enums/Core';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`
      UPDATE tbl_customers
      SET
        meta = COALESCE(meta, '{}'::jsonb) || '{"bureauProvider": "${BureauProviderEnum.EXPERIAN}"}'::jsonb
      WHERE meta ->> 'bureauRating' IS NOT NULL
`);
  }

  public async down(): Promise<void> {
    await this.raw(`
      UPDATE tbl_customers
      SET
        meta = meta - 'bureauProvider'
      WHERE meta ->> 'bureauProvider' = '${BureauProviderEnum.EXPERIAN}'
    `);
  }
}
