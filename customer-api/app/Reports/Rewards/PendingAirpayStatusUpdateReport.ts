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
  meta: PaymentTransactionMetaType;
  transactionInitiateDate: DateTime;
};

type AirpayTransactionStatusReportDataType = {
  'Transaction Id': string;
  'Order ID': string;
  'Customer ID': string;
  mobile: string;
  Code: string;
  'Transaction Status': string;
  'Payment Gateway': string;
  'Voucher Partner': string;
  'Voucher ID': string;
  'Product Code': string;
  'Transaction Initiate Date': string;
  'Refund Initiated Date': string;
};

const PendingAirpayStatusUpdateFields = [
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

class PendingAirpayStatusUpdateReport {
  private logger = new Logger();

  private reportPath = path.join(os.tmpdir(), `pending_airpay_status_update_${Date.now()}.csv`);

  public async getData(fromDate: string): Promise<GetDataType[]> {
    return PaymentTransaction.query()
      .leftJoin(Mobile.table, Mobile.queryColumn('customerId'), PaymentTransaction.queryColumn('customerId'))
      .leftJoin(Customer.table, Customer.queryColumn('id'), PaymentTransaction.queryColumn('customerId'))
      .andWhereIn(`${PaymentTransaction.queryColumn('transactionStatus')}`, [
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.DROPPED,
        PaymentTransactionStatusEnum.INCOMPLETE,
        PaymentTransactionStatusEnum.BOUNCED,
        PaymentTransactionStatusEnum.NO_RECORDS,
        PaymentTransactionStatusEnum.OTHER,
        PaymentTransactionStatusEnum.REFUND_INITIATED,
        PaymentTransactionStatusEnum.PENDING,
      ])
      .andWhere(PaymentTransaction.queryColumn('productType'), AirpayTransactionProductTypeEnum.REWARD)
      .andWhereRaw(`${PaymentTransaction.queryColumn('createdAt')} < '${fromDate}'`)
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

  public async getReport(startDate: string): Promise<string> {
    const ccJson2csv = new json2csvTransform(
      { fields: PendingAirpayStatusUpdateFields },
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
        this.logger.logUpdate(
          `Inserted Payment Transaction Status Report Data ${Utils.getProgressBar(i + 1, logs.length)}`,
        );
      }
    }

    ccReportFile.close();
    this.logger.info(`Insert Completed`);
    return ccReportFile.path as string;
  }

  public processData(data: GetDataType): AirpayTransactionStatusReportDataType {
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
      'Payment Gateway': data.paymentGateway || 'AIRPAY',
      'Voucher Partner': meta?.voucher?.partner ?? '',
      'Voucher ID': meta?.voucher?.id ?? '',
      'Product Code': meta?.voucher?.productCode ?? '',
      'Transaction Initiate Date': transactionInitiateDate?.toFormat('dd-LLL-yyyy') ?? '',
      'Refund Initiated Date': refundInitiatedDate ?? '',
    };
  }
}

export default new PendingAirpayStatusUpdateReport();
