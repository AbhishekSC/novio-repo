import { BaseCommand } from '@adonisjs/core/build/standalone';
import BureauReport from 'App/Models/BureauReport';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import BureauReportQueue from 'App/Queues/BureauReportQueue';
import Utils from 'App/Utils/Utils';
import { NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';
import { BureauReportFetchIntervalDurationEnum, BureauReportFetchIntervalUnit } from 'Contracts/constants/bureau';
import Database from '@ioc:Adonis/Lucid/Database';

type GetDataType = {
  customer_id: number;
};

export type OptionsType = {
  batchSize?: number;
  lastCustomerId?: number;
  countOnly?: boolean;
};

export default class RefreshBureauReport extends BaseCommand {
  public static commandName = 'bureau:report-refresh';

  public static description = 'Automatically refresh bureau reports which are older than 30 days';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const batchSize = 1000;
    const [{ count }] = (await this.getData({ countOnly: true })) as CountType[];

    if (!count) {
      this.logger.log('No bureau reports found.\nExiting the process...');
      process.exit();
    }
    this.logger.info(`${count} bureau reports found`);

    let processedCount = 0;
    let lastCustomerId = 0;

    while (processedCount < count) {
      const data = (await this.getData({ lastCustomerId, batchSize })) as GetDataType[];

      if (data.length === 0) {
        break;
      }

      for (const item of data) {
        try {
          await BureauReportQueue.send({ customerId: item.customer_id, isRefresh: true });
          processedCount++;
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(processedCount, count)}`);
        } catch (error) {
          this.logger.error(error);
        }
        lastCustomerId = item.customer_id;
      }
    }

    this.logger.info(`Process Completed.`);
    process.exit();
  }

  private async getData(options: OptionsType): Promise<CountType[] | GetDataType[]> {
    const refreshDateThreshold = DateTime.now()
      .minus({ [BureauReportFetchIntervalDurationEnum.MONTHS]: BureauReportFetchIntervalUnit })
      .toISO() as string;
    const now = DateTime.now().toISO() as string;

    if (options?.countOnly) {
      /*
       * COUNT query using UNION ALL for better index usage
       * Split into 2 efficient queries and combine counts
       */
      const result = await Database.rawQuery<{ rows: CountType[] }>(
        `
        SELECT COUNT(*) as count FROM (
          SELECT cnsp.customer_id
          FROM ${CustomerNovioScorePlan.table} cnsp
          INNER JOIN ${BureauReport.table} br ON br.customer_id = cnsp.customer_id
          WHERE cnsp.status = ?
            AND cnsp.end_date > ?
            AND cnsp.start_date <= ?
            AND br.refresh_date <= ?
          
          UNION ALL
          
          SELECT cnsp.customer_id
          FROM ${CustomerNovioScorePlan.table} cnsp
          WHERE cnsp.status = ?
            AND cnsp.end_date > ?
            AND cnsp.start_date <= ?
            AND NOT EXISTS (
              SELECT 1 FROM ${BureauReport.table} br
              WHERE br.customer_id = cnsp.customer_id
            )
        ) AS combined
        `,
        [
          NovioScorePlanStatusEnum.ACTIVE,
          now,
          refreshDateThreshold,
          refreshDateThreshold,
          NovioScorePlanStatusEnum.ACTIVE,
          now,
          refreshDateThreshold,
        ],
      );
      return result.rows;
    }

    /*
     * Data query using UNION ALL with keyset pagination
     * - Keyset pagination (WHERE customer_id > lastId) is O(1) vs OFFSET which is O(n)
     * - UNION ALL avoids OR condition, allowing better index usage
     * - Each subquery can use its optimal index
     */
    const result = await Database.rawQuery<{ rows: GetDataType[] }>(
      `
      SELECT customer_id FROM (
        -- Case 1: Existing bureau reports needing refresh
        SELECT cnsp.customer_id
        FROM ${CustomerNovioScorePlan.table} cnsp
        INNER JOIN ${BureauReport.table} br ON br.customer_id = cnsp.customer_id
        WHERE cnsp.status = ?
          AND cnsp.end_date > ?
          AND cnsp.start_date <= ?
          AND br.refresh_date <= ?
          AND cnsp.customer_id > ?
        
        UNION ALL
        
        -- Case 2: No bureau report exists (new fetch)
        SELECT cnsp.customer_id
        FROM ${CustomerNovioScorePlan.table} cnsp
        WHERE cnsp.status = ?
          AND cnsp.end_date > ?
          AND cnsp.start_date <= ?
          AND cnsp.customer_id > ?
          AND NOT EXISTS (
            SELECT 1 FROM ${BureauReport.table} br
            WHERE br.customer_id = cnsp.customer_id
          )
      ) AS combined
      ORDER BY customer_id ASC
      LIMIT ?
      `,
      [
        NovioScorePlanStatusEnum.ACTIVE,
        now,
        refreshDateThreshold,
        refreshDateThreshold,
        options.lastCustomerId || 0,
        NovioScorePlanStatusEnum.ACTIVE,
        now,
        refreshDateThreshold,
        options.lastCustomerId || 0,
        options.batchSize || 1000,
      ],
    );

    return result.rows;
  }
}
