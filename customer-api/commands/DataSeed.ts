import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { join } from 'path';

import Env from '@ioc:Adonis/Core/Env';
import Database from '@ioc:Adonis/Lucid/Database';
import _ from 'lodash';
import { BaseEnhancedModelType } from 'App/Models/BaseEnhancedModel';

export default class DataSeed extends BaseCommand {
  public static commandName = 'data:seed';

  public static description = 'Seed Data for various models';

  @flags.string({ description: 'Name of the Model for seeding the data' })
  public model: string;

  @flags.string({ description: 'Path of directory where seed data is stored' })
  public path: string;

  @flags.boolean({ description: 'Do quick insert by skipping validation' })
  public quick: boolean;

  @flags.number({ description: 'Chunk Size' })
  public chunkSize = 100;

  public static settings = {
    loadApp: true,
  };

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    if (!this.model) {
      this.logger.error('Please provide --model');
      return;
    }

    Env.set('DISABLE_AUDIT_LOG', true);

    const hrStart = process.hrtime();

    if (this.model) {
      await this.importModel(this.model);
    }

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');

    process.exit();
  }

  public async importModel(name: string): Promise<void> {
    this.logger.info(`Importing Data for "${name}"`);

    this.logger.log('Data read begins');
    const data = await this.getData(name);

    await Database.beginGlobalTransaction();

    try {
      this.logger.log('Data delete begins');
      const model = await this.getModel(name);
      await model.query().delete();

      this.logger.log('Data insert begins');
      const chunks = _.chunk(data, this.chunkSize);
      for (const [i, chunk] of chunks.entries()) {
        const promises = [];
        for (const values of chunk) {
          if (this.quick) {
            promises.push(model.create(values));
          } else {
            promises.push(model.validateCreate(values));
          }
        }
        try {
          await Promise.all(promises);
          this.logger.logUpdate(`Inserted ${this.getProgressBar(i * this.chunkSize + chunk.length, data.length)}`);
        } catch (error) {
          this.logger.error('Error inserting data');
          this.logger.error(JSON.stringify(chunk));
          await Database.rollbackGlobalTransaction();
          this.logger.error(error);
          if (error.messages) {
            this.logger.error(JSON.stringify(error.messages));
          }
          await this.exit();
        }
      }
    } catch (error) {
      this.logger.error('Error processing data');
      await Database.rollbackGlobalTransaction();
      this.logger.error(error);
      if (error.messages) {
        this.logger.error(JSON.stringify(error.messages));
      }
      await this.exit();
    }
    await Database.commitGlobalTransaction();
    this.logger.log('Data insert complete');
  }

  public async getModel(name: string): Promise<BaseEnhancedModelType> {
    return (await import(join(this.application.appRoot, 'app', 'Models', name))).default;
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
    return this.path || join(this.application.appRoot, '/.data/customer-seed-data');
  }

  private getFilePath(name: string): string {
    return join(this.getBasePath(), '/', name);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async readFile(path: string): Promise<any[]> {
    try {
      return (await import(path)).default;
    } catch (error) {
      if (error.code === 'MODULE_NOT_FOUND') {
        this.logger.error(`Unable to find model seed file "${path}"`);
      } else {
        console.log(error);
      }
      process.exit();
    }
  }
}
