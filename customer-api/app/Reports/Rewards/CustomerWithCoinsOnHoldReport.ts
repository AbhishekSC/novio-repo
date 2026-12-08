import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { Transform as json2csvTransform } from 'json2csv';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import os from 'os';

type GetDataType = {
  customerId: number;
  mobile: number;
  code: string;
  totalCoins: number;
  holdCoins: number;
  spentCoins: number;
  balanceCoins: number;
  date: string;
};

type CustomerWithCoinsOnHoldReportDataType = {
  'Customer ID': string;
  mobile: string;
  Code: string;
  'Total Coins': string;
  'Hold Coins': string;
  'Spent Coins': string;
  Balance: string;
  Date: string;
};

const CustomerWithCoinsOnHoldFields = [
  'Customer ID',
  'mobile',
  'Code',
  'Total Coins',
  'Hold Coins',
  'Spent Coins',
  'Balance',
  'Date',
];

class CustomerWithCoinsOnHoldReport {
  private logger = new Logger();

  private reportPath = path.join(os.tmpdir(), `customer_with_coins_on_hold_${Date.now()}.csv`);

  // RewardsSummary now lives in reward-service — bridge instead of the local
  // query, which always returned empty results for any post-migration row.
  // (The original's CustomerReward join contributed no selected field and
  // used a join key that didn't even match its intent — dropped, not ported.)
  // mobile/code (genuinely local) are merged in afterward.
  public async getData(fromDate: string): Promise<GetDataType[]> {
    const rows = await RewardServiceReadClient.getCustomersWithCoinsOnHoldReportRows(fromDate);
    if (rows.length === 0) {
      return [];
    }

    const customerIds = [...new Set(rows.map((row) => row.customerId))];
    const mobiles = await Mobile.query().whereIn(Mobile.queryColumn('customerId'), customerIds);
    const customers = await Customer.query().whereIn(Customer.queryColumn('id'), customerIds);
    const mobileByCustomerId = new Map(mobiles.map((m) => [m.customerId, m.mobile]));
    const codeByCustomerId = new Map(customers.map((c) => [c.id, c.code]));

    return rows.map((row) => ({
      customerId: row.customerId,
      mobile: (mobileByCustomerId.get(row.customerId) ?? '') as unknown as number,
      code: codeByCustomerId.get(row.customerId) ?? '',
      totalCoins: row.totalCoins,
      holdCoins: row.holdCoins,
      spentCoins: row.spentCoins,
      balanceCoins: row.balanceCoins,
      date: row.date,
    }));
  }

  public async getReport(startDate: string): Promise<string> {
    const ccJson2csv = new json2csvTransform(
      { fields: CustomerWithCoinsOnHoldFields },
      { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
    );

    const ccReportFile = fs.createWriteStream(this.reportPath, {
      flags: 'w',
      highWaterMark: 1024 * 1024,
    });

    const readableStream = new Readable({
      objectMode: true,
      read(): void {
        /** */
      },
    });
    readableStream.pipe(ccJson2csv).pipe(ccReportFile);

    const logs = await this.getData(startDate);

    if (!logs.length) {
      ccReportFile.close();
      return ccReportFile.path as string;
    } else {
      for (const [i, log] of logs.entries()) {
        const data = this.processData(log as GetDataType);
        readableStream.push(data);
        this.logger.logUpdate(`Inserted Customer Coins On Hold Data ${Utils.getProgressBar(i + 1, logs.length)}`);
      }
    }

    ccReportFile.close();
    this.logger.info(`Insert Completed`);
    return ccReportFile.path as string;
  }

  public processData(data: GetDataType): CustomerWithCoinsOnHoldReportDataType {
    const date = DateTime.fromJSDate(new Date(data.date as unknown as string));
    let reportedDate = '';
    if (date?.isValid) {
      reportedDate = date.toFormat('dd-LLL-yyyy t') ?? '';
    }
    return {
      'Customer ID': '#' + String(data.customerId),
      mobile: String(data.mobile) ?? '',
      Code: data.code,
      'Total Coins': String(data.totalCoins ?? ''),
      'Hold Coins': String(data.holdCoins ?? ''),
      'Spent Coins': String(data.spentCoins ?? ''),
      Balance: String(data.balanceCoins) ?? '',
      Date: reportedDate,
    };
  }
}

export default new CustomerWithCoinsOnHoldReport();
