import { Logger } from '@poppinss/cliui/build/src/Logger';
import Customer from 'App/Models/Customer';
import RewardsVelocityLog from 'App/Models/RewardsVelocityLog';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

type RewardsVelocityResponseType = {
  code: string;
  voucherId: string;
  level: string;
  reason: string;
  createdAt: Date;
  timeframe: string;
  count: number;
  limit: number;
};

export default class CustomerRewardsVelocityAlertReport {
  private logger = new Logger();

  public async generateRewardsVelocityReport(): Promise<{ status: boolean; link?: string }> {
    const batchSize = 1000;
    const [{ count: totalCount }] = (await this.getData({ countOnly: true })) as CountType[];

    const fileName = `rewards_velocity_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });
    if (totalCount === 0) {
      return { status: false };
    }

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const reportData = (await this.getData({
        offset,
        batchSize,
      })) as RewardsVelocityResponseType[];
      for (const [index, row] of reportData.entries()) {
        const reportObject = {
          'novio ID': row.code,
          'Voucher ID': row.voucherId,
          Level: row.level,
          valueBreached: row.reason,
          timeframe: row.timeframe,
          limit: row.limit,
          count: row.count,
          'created At': DateTime.fromJSDate(row.createdAt).toFormat('yyyy-MM-dd HH:mm:ss'),
        };
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(reportObject, readStream, writeStream);
        }
        readStream.push(reportObject);
        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
      }
    }
    const link = await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
    return { status: true, link };
  }

  public async getData(
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>,
  ): Promise<RewardsVelocityResponseType[] | CountType[]> {
    if (options.countOnly) {
      return RewardsVelocityLog.query()
        .count('*')
        .pojo<CountType>()
        .whereRaw(`${RewardsVelocityLog.queryColumn('createdAt')}  BETWEEN NOW() - INTERVAL '15 MINUTES' AND NOW()`);
    }

    return RewardsVelocityLog.query()
      .select(
        `${RewardsVelocityLog.queryColumn('voucherId')} as voucherId`,
        RewardsVelocityLog.queryColumn('level'),
        RewardsVelocityLog.queryColumn('reason'),
        RewardsVelocityLog.queryColumn('timeframe'),
        RewardsVelocityLog.queryColumn('limit'),
        RewardsVelocityLog.queryColumn('count'),
        `${RewardsVelocityLog.queryColumn('createdAt')} as createdAt`,
        Customer.queryColumn('code'),
      )
      .pojo<RewardsVelocityResponseType>()
      .innerJoin(Customer.table, Customer.queryColumn('id'), RewardsVelocityLog.queryColumn('customerId'))
      .whereRaw(`${RewardsVelocityLog.queryColumn('createdAt')}  BETWEEN NOW() - INTERVAL '15 MINUTES' AND NOW()`)
      .orderBy(RewardsVelocityLog.queryColumn('createdAt'), 'desc')
      .offset(options.offset || 0)
      .limit(options.batchSize || 1000);
  }
}
