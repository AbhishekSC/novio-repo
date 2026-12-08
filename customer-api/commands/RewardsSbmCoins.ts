import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SbmRewardsQueue from 'App/Queues/SbmRewardsQueue';
import SpenseService, { SpenseStatusEnum } from 'App/Libraries/Spense';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';

export default class RewardsSbmCoins extends BaseCommand {
  public static commandName = 'rewards:sbm-coins-fetch';

  public static description = 'Fetch SBM rewards coins';

  @flags.string({ description: 'provide a date' })
  public date: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const maxLimit = 500;
    const requestDate = this.date || DateTime.now().minus({ days: 1 }).toFormat('yyyy-MM-dd');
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
        throw new Error('Error at API call');
      }
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
