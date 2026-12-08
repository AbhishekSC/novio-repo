import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { Transform as json2csvTransform } from 'json2csv';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import os from 'os';

type GetDataType = {
  transactionId: number;
  orderId: number;
  customerId: number;
  mobile: number;
  code: string;
  paymentGateway: string;
  transactionStatus: PaymentTransactionStatusEnum;
  rewardAssignmentStatus: RewardsStatusEnum;
  meta: PaymentTransactionMetaType;
  transactionInitiateDate: DateTime | null;
};

type RewardsAssignmentFailedDataType = {
  'Transaction Id': string;
  'Order ID': string;
  'Customer ID': string;
  mobile: string;
  Code: string;
  'Payment Gateway': string;
  'Transaction Status': string;
  'Reward Assignment Status': string;
  'Voucher Partner': string;
  'Voucher ID': string;
  'Product Code': string;
  'Transaction Initiate Date': string;
  'Refund Initiated Date': string;
};

const FailedRewardsAssignmentFields = [
  'Transaction Id',
  'Order ID',
  'Customer ID',
  'mobile',
  'Code',
  'Payment Gateway',
  'Transaction Status',
  'Reward Assignment Status',
  'Voucher Partner',
  'Voucher ID',
  'Product Code',
  'Transaction Initiate Date',
  'Refund Initiated Date',
];

class FailedRewardsAssignmentReport {
  private logger = new Logger();

  // path.join(os.tmpdir(), `rewards_customer_failed_transaction_${Date.now()}.csv`),
  private reportPath = path.join(os.tmpdir(), `failed_rewards_assignment_${Date.now()}.csv`);

  // CustomerReward/the reward-assignment join now live in reward-service —
  // bridge instead of the local SQL join, which always returned empty
  // results for any post-migration row. mobile/code (genuinely local) are
  // merged in afterward.
  public async getData(fromDate: string, toDate: string): Promise<GetDataType[]> {
    const rows = await RewardServiceReadClient.getFailedRewardsAssignmentReportRows(fromDate, toDate);
    if (rows.length === 0) {
      return [];
    }

    const customerIds = [...new Set(rows.map((row) => row.customerId))];
    const mobiles = await Mobile.query().whereIn(Mobile.queryColumn('customerId'), customerIds);
    const customers = await Customer.query().whereIn(Customer.queryColumn('id'), customerIds);
    const mobileByCustomerId = new Map(mobiles.map((m) => [m.customerId, m.mobile]));
    const codeByCustomerId = new Map(customers.map((c) => [c.id, c.code]));

    return rows.map((row) => ({
      transactionId: row.transactionId,
      orderId: row.orderId as unknown as number,
      customerId: row.customerId,
      mobile: (mobileByCustomerId.get(row.customerId) ?? '') as unknown as number,
      code: codeByCustomerId.get(row.customerId) ?? '',
      paymentGateway: row.paymentGateway ?? '',
      transactionStatus: row.transactionStatus as PaymentTransactionStatusEnum,
      rewardAssignmentStatus: row.rewardAssignmentStatus as RewardsStatusEnum,
      meta: row.meta,
      transactionInitiateDate: row.transactionInitiateDate ? DateTime.fromISO(row.transactionInitiateDate) : null,
    }));
  }

  public async getReport(startDate: string, endDate: string): Promise<string> {
    const ccJson2csv = new json2csvTransform(
      { fields: FailedRewardsAssignmentFields },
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

    const logs = await this.getData(startDate, endDate);

    if (!logs.length) {
      ccReportFile.close();
      return ccReportFile.path as string;
    } else {
      for (const [i, log] of logs.entries()) {
        const data = this.processData(log as GetDataType);
        readableStream.push(data);
        this.logger.logUpdate(`Inserted Failed Rewards Assignment Data ${Utils.getProgressBar(i + 1, logs.length)}`);
      }
    }

    ccReportFile.close();
    this.logger.info(`Insert Completed`);
    return ccReportFile.path as string;
  }

  public processData(data: GetDataType): RewardsAssignmentFailedDataType {
    const meta = data.meta;
    const date = DateTime.fromJSDate(new Date(meta?.refundInitiationDate as unknown as string));
    const transactionInitiateDate = data.transactionInitiateDate;
    let refundInitiatedDate;
    if (date?.isValid) {
      refundInitiatedDate = date.toFormat('dd-LLL-yyyy');
    }
    return {
      'Transaction Id': '#' + String(data.transactionId),
      'Order ID': String(data.orderId),
      'Customer ID': '#' + String(data.customerId),
      mobile: String(data.mobile),
      Code: String(data.code),
      'Payment Gateway': data.paymentGateway ?? '',
      'Transaction Status': data.transactionStatus,
      'Reward Assignment Status': data.rewardAssignmentStatus,
      'Voucher Partner': meta?.voucher?.partner ?? '',
      'Voucher ID': meta?.voucher?.id ?? '',
      'Product Code': meta?.voucher?.productCode ?? '',
      'Transaction Initiate Date': transactionInitiateDate?.toFormat('dd-LLL-yyyy') ?? '',
      'Refund Initiated Date': refundInitiatedDate ?? '',
    };
  }
}

export default new FailedRewardsAssignmentReport();
