import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { join } from 'path';
import fs from 'fs';

export default class MakeIobMigration extends BaseCommand {
  public static commandName = 'make:migration:iob';

  public static description = 'Create migration for IOB DB';

  @flags.string({ description: 'Name of the migration file' })
  public name: string;

  public async run(): Promise<void> {
    const name = this.name;

    if (!name) {
      this.logger.error('Migration name required. Example: node ace make:migration:iob create_table_name');
      return;
    }

    const timestamp = new Date().getTime();
    const fileName = `${timestamp}_${name}.ts`;
    const className = this.toClassName(name);

    const filePath = join(this.application.appRoot, 'database/iob/migrations', fileName);

    const dir = join(this.application.appRoot, 'database/iob/migrations');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const template = `import BaseSchema from '@ioc:Adonis/Lucid/Schema';

export default class ${className} extends BaseSchema {
  public tableName = '${name}';

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigInteger('id').primary();
      table.dateTime('created_at').index();
      table.dateTime('updated_at').index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
`;

    fs.writeFileSync(filePath, template);

    this.logger.success(`Migration created: ${filePath}`);
  }

  private toClassName(name: string): string {
    return name
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('');
  }
}
