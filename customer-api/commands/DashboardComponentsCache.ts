import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import CustomerDashboardService from 'App/Services/CustomerDashboardService';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheKeyEnum } from 'Contracts/enums/Cache';
import Utils from 'App/Utils/Utils';

export default class DashboardComponentsCache extends BaseCommand {
  public static commandName = 'cache:dashboard';

  public static description = `Cache the Dashboard's Static components`;

  public static settings = {
    loadApp: true,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    await Cache.forget(CacheKeyEnum.DASHBOARD);
    await CustomerDashboardService.getStaticDashboard();

    const dashBoardDetails = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.DASHBOARD);
    if (!dashBoardDetails?.length) {
      this.logger.info('PROCESS FAILED!!!');
    } else {
      this.logger.info('PROCESS COMPLETED!!!');
    }
  }
}
