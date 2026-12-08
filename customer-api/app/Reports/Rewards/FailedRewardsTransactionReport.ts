import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { Transform as json2csvTransform } from 'json2csv';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
import os from 'os';
import { PaymentGatewayEnum } from '../../../contracts/enums/OnArrival';

type GetDataType = {
  transactionId: number;
  orderId: number;
  customerId: number;
  mobile: number;
  code: string;
  transactionStatus: PaymentTransactionStatusEnum;
  paymentGateway: PaymentGatewayEnum;
  rewardAssignmentStatus: RewardsStatusEnum;
  meta: PaymentTransactionMetaType;
  transactionInitiateDate: DateTime;
};

type FailedTransactionReportDataType = {
  'Transaction Id': string;
  'Order ID': string;
  'Customer ID': string;
  mobile: string;
  Code: string;
  'Transaction Status': string;
  'Payment Gateway': PaymentGatewayEnum;
  'Voucher Partner': string;
  'Voucher ID': string;
  'Product Code': string;
  'Transaction Initiate Date': string;
  'Refund Initiated Date': string;
};

const failedTransactionReportFields = [
  'Transaction Id',
  'Order ID',
  'Customer ID',
  'mobile',
  'Code',
  'Transaction Status',
  'Payment Gateway',
  'Voucher Partner',
  'Voucher ID',
  'Product Code',
  'Transaction Initiate Date',
  'Refund Initiated Date',
];

class FailedRewardsTransactionReport {
  private logger = new Logger();

  private reportPath = path.join(os.tmpdir(), `failed_rewards_transactions_${Date.now()}.csv`);

  public async getData(fromDate: string, toDate: string): Promise<GetDataType[]> {
    return PaymentTransaction.query()
      .leftJoin(Mobile.table, Mobile.queryColumn('customerId'), PaymentTransaction.queryColumn('customerId'))
      .leftJoin(Customer.table, Customer.queryColumn('id'), PaymentTransaction.queryColumn('customerId'))
      .where(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.FAILED)
      .andWhere(PaymentTransaction.queryColumn('productType'), AirpayTransactionProductTypeEnum.REWARD)
      .whereBetween(PaymentTransaction.queryColumn('updatedAt'), [fromDate, toDate])
      .pojo<GetDataType>()
      .select([
        `${PaymentTransaction.queryColumn('id')} as transactionId`,
        `${PaymentTransaction.queryColumn('orderId')} AS orderId`,
        `${PaymentTransaction.queryColumn('customerId')} AS customerId`,
        `${Mobile.queryColumn('mobile')} AS mobile`,
        `${Customer.queryColumn('code')} AS code`,
        `${PaymentTransaction.queryColumn('transactionStatus')} AS transactionStatus`,
        `${PaymentTransaction.queryColumn('paymentGateway')} AS paymentGateway`,
        `${PaymentTransaction.queryColumn('meta')} AS meta`,
        `${PaymentTransaction.queryColumn('createdAt')} AS transactionInitiateDate`,
      ])
      .orderBy(`${PaymentTransaction.queryColumn('createdAt')}`, 'desc');
  }

  public async getReport(startDate: string, endDate: string): Promise<string> {
    const ccJson2csv = new json2csvTransform(
      { fields: failedTransactionReportFields },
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
        this.logger.logUpdate(`Inserted Failed Transaction Data ${Utils.getProgressBar(i + 1, logs.length)}`);
      }
    }

    ccReportFile.close();
    this.logger.info(`Insert Completed`);
    return ccReportFile.path as string;
  }

  public processData(data: GetDataType): FailedTransactionReportDataType {
    const meta = data.meta;
    const date = DateTime.fromJSDate(new Date(meta?.refundInitiationDate as unknown as string));
    const transactionInitiateDate = DateTime.fromJSDate(new Date(data.transactionInitiateDate as unknown as string));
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
      'Transaction Status': data.transactionStatus,
      'Payment Gateway': data?.paymentGateway || '',
      'Voucher Partner': meta?.voucher?.partner ?? '',
      'Voucher ID': meta?.voucher?.id ?? '',
      'Product Code': meta?.voucher?.productCode ?? '',
      'Transaction Initiate Date': transactionInitiateDate?.toFormat('dd-LLL-yyyy') ?? '',
      'Refund Initiated Date': refundInitiatedDate ?? '',
    };
  }
}

export default new FailedRewardsTransactionReport();
