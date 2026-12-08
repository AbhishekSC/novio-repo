import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import ThriweApiService from 'App/Libraries/Thriwe';
import { CacheKeyEnum } from 'Contracts/enums/Cache';

export default class ThriweStoreValuePacksCommand extends BaseCommand {
  public static commandName = 'thriwe:store_value_pack';

  public static description = 'Fetch Thriew value packs and store in cache';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    try {
      this.logger.info('PROCESS STARTED!!!');

      await Cache.tags(CacheKeyEnum.ALL_VALUE_PACKS_WITH_DETAILS).flush();
      await ThriweApiService.fetchAllBenefitGroupWithDetails();

      this.logger.info('PROCESS STOPPED!!!');
    } catch (error) {
      console.log(error.message ?? error);
    }
  }
}
