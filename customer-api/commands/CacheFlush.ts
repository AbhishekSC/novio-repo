import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheKeyEnum } from 'Contracts/enums/Cache';

export default class CacheFlush extends BaseCommand {
  public static commandName = 'cache:flush';

  public static description = 'Flush Cached Data';

  @flags.boolean({ description: 'Flush all cached data' })
  public all: boolean;

  @flags.string({ description: 'Flush cache for the given group' })
  public group: string;

  @flags.array({ description: 'Flush cache for the given tag(s)' })
  public tags: string[];

  public static settings = {
    loadApp: true,
  };

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    if (!this.all && !this.group && !this.tags) {
      this.logger.error('Please provide either --all or --group or --tags');
      return;
    }

    if (this.all && this.group && this.tags) {
      this.logger.error('--all and --group and --tags cannot be used together.');
      return;
    }

    if (this.all) {
      await Cache.flush();
    } else if (this.tags?.length) {
      for (const tag of this.tags) {
        await Cache.forget(tag);
      }
    } else if (this.group) {
      switch (this.group) {
        case 'CREDILIO_LENDER_MASTER':
          await this.flushCredilioLenderMaster();
          break;
        default:
          this.logger.error(`Invalid Group '${this.group}'`);
          return;
      }
    }
    process.exit();
  }

  private async flushCredilioLenderMaster(): Promise<void> {
    await Cache.tags(CacheKeyEnum.CREDILIO_MASTER_ALL, CacheKeyEnum.LENDER_MASTER_ALL).flush();
  }
}
