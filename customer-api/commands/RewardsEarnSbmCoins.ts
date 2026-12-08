import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SpenseService, { SpenseStatusEnum } from 'App/Libraries/Spense';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import SbmRewardsQueue from 'App/Queues/SbmRewardsQueue';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

export default class RewardsEarnSbmCoins extends BaseCommand {
  public static commandName = 'rewards:earn-sbm-coins';

  public static description = 'Fetch SBM reward coins for a given date range and enqueue them for processing';

  @flags.string({ description: 'Date from which to fetch sbm coins.' })
  public from: string;

  @flags.string({ description: 'Date till when to fetch sbm coins.' })
  public to: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const maxLimit = 500;

    if (!this.from || !this.to) {
      this.logger.error('Please provide --from and --to date');
      return;
    }
    const dates = this.getBetweenDate(this.to, this.from);
    for (let dateIndex = 1; dateIndex <= dates.length; dateIndex++) {
      const date = dates[dateIndex - 1];
      const requestDate = date;
      try {
        const sbmRewardsCoins = await SpenseService.getSbmRewardsCoins({
          request: {
            limit: 1,
            page: 1,
            date: requestDate,
          },
          step: SpenseStepEnum.FETCH_SBM_REWARD_COINS_COUNT,
        });
        const groupId = Utils.stringNanoid(20);
        if (sbmRewardsCoins.status === SpenseStatusEnum.SUCCESS && sbmRewardsCoins.response) {
          const { totalRecords } = sbmRewardsCoins.response;
          if (totalRecords) {
            const totalPage = Math.ceil(totalRecords / maxLimit);
            for (let i = 1; i <= totalPage; i++) {
              try {
                await Utils.delay(2000);
                await SbmRewardsQueue.send({ limit: maxLimit, page: i, requestDate, groupId });
              } catch (error) {
                this.logger.error(error);
              }
              this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i, totalPage)}`);
            }
          }
        } else {
          throw new Error(`Error at API call date::${requestDate}`);
        }
      } catch (error) {
        this.logger.error(error);
      }
      this.logger.logUpdate(`PROGRESS DATA :: ${date} ${Utils.getProgressBar(dateIndex, dates.length)}`);
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }

  public getBetweenDate(to: string, from: string): string[] {
    const dates = [];
    if (to && from) {
      let currentDate = DateTime.fromISO(from);
      const endDate = DateTime.fromISO(to);
      while (currentDate.toMillis() <= endDate.toMillis()) {
        dates.push(currentDate);
        currentDate = currentDate.plus({ days: 1 });
      }
    }
    return dates?.map((date: DateTime) => date.toFormat('yyyy-MM-dd'));
  }
}
