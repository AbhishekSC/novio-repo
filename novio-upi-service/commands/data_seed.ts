import { BaseCommand, flags } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import db from '@adonisjs/lucid/services/db';
import _ from 'lodash';
import app from '@adonisjs/core/services/app';

export default class DataSeed extends BaseCommand {
  static readonly commandName = 'data:seed';

  static readonly description = 'Seed Data for various models';

  static readonly options: CommandOptions = {
    startApp: true,
    staysAlive: true,
  };

  @flags.string({ description: 'Name of the Model for seeding the data' })
  declare model: string;

  @flags.string({ description: 'Path of directory where seed data is stored' })
  declare path: string;

  @flags.boolean({ description: 'Do quick insert by skipping validation' })
  declare quick: boolean;

  @flags.number({ description: 'Chunk Size', default: 100 })
  declare chunkSize: number;

  async run(): Promise<void> {
    if (!this.model) {
      this.logger.error('Please provide --model');
      return;
    }

    const hrStart = process.hrtime();

    if (this.model) {
      await this.importModel(this.model);
    }

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, { suffix: 'STATS' });

    process.exit();
  }

  async importModel(name: string): Promise<void> {
    this.logger.info(`Importing Data for "${name}"`);

    this.logger.log('Data read begins');
    const data = await this.getData(name);

    await db.beginGlobalTransaction();

    this.logger.log('Data delete begins');
    const Model = await this.getModel(name);
    await Model.query().delete();

    this.logger.log('Data insert begins');
    const validator = this.quick ? null : await this.getValidator(name);
    const chunks = _.chunk(data, this.chunkSize);
    for (const [i, chunkValues] of chunks.entries()) {
      for (const values of chunkValues) {
        try {
          if (validator) {
            // Validate before creating
            const validatedData = await validator.validate(values);
            await Model.create(validatedData as Record<string, unknown>);
          } else {
            // Quick mode - skip validation
            await Model.create(values);
          }
        } catch (error) {
          this.logger.error('Error inserting data');
          this.logger.error(JSON.stringify(chunkValues));
          await db.rollbackGlobalTransaction();
          this.logger.error(error as Error);
          if ((error as { messages?: unknown }).messages) {
            this.logger.error(JSON.stringify((error as { messages: unknown }).messages));
          }
          process.exit();
        }
      }
      this.logger.logUpdate(`Inserted ${this.getProgressBar(i * this.chunkSize + chunkValues.length, data.length)}`);
    }
    await db.commitGlobalTransaction();
    this.logger.log('Data insert complete');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getModel(name: string): Promise<any> {
    const modelName = _.snakeCase(name);
    const modelModule = await import(`#models/${modelName}`);
    return modelModule.default;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getValidator(name: string): Promise<any> {
    const validatorName = `${_.snakeCase(name)}_create_validator`;
    try {
      const validatorModule = await import(`#validators/models/${validatorName}`);
      // Validator is a named export with camelCase name
      const camelCaseValidatorName = _.camelCase(validatorName);
      return validatorModule[camelCaseValidatorName];
    } catch {
      this.logger.warning(`Validator not found for "${name}", skipping validation`);
      return null;
    }
  }

  private getProgressBar(current: number, total: number): string {
    const percent = Math.floor((current / total) * 100);
    const completed = Math.ceil(percent / 3);
    const incomplete = Math.ceil((100 - percent) / 3);
    return `[${new Array(completed).join('=')}${new Array(incomplete).join(' ')}] ${percent}% :: ${current}/${total}`;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async getData(name: string): Promise<any[]> {
    const filePath = this.getFilePath(name);
    return this.readFile(filePath);
  }

  private getBasePath(): string {
    const appRoot = typeof app.appRoot === 'string' ? app.appRoot : fileURLToPath(app.appRoot);
    return this.path || join(appRoot, '.data/upi-seed-data');
  }

  private getFilePath(name: string): string {
    return join(this.getBasePath(), `${name}.json`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async readFile(path: string): Promise<any[]> {
    try {
      const module = await import(path, { with: { type: 'json' } });
      return module.default;
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_MODULE_NOT_FOUND') {
        this.logger.error(`Unable to find model seed file "${path}"`);
      } else {
        console.log(error);
      }
      process.exit();
    }
  }
}
