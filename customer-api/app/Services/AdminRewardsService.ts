import Database, { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
// Migrated to novio-reward-service — RewardsSummary/RewardsSummaryStatusEnum
// were only used by the now-retired getRewardsCoinsOld() below.
// import RewardsSummary from 'App/Models/RewardsSummary';
// import { RewardsSummaryStatusEnum } from 'Contracts/enums/Rewards';
import { DateTime } from 'luxon';
import RewardsService, { RewardsTransactionResponseType } from './RewardsService';
// CustomerReward migrated to novio-reward-service; PaymentTransaction stays
// local but is no longer joined here directly — reward-service now fetches
// it via payment-api/v1/transactions. Both imports only remain live for the
// commented-out getRewardsListOld() reference below.
// import CustomerReward from 'App/Models/CustomerReward';
// import PaymentTransaction from 'App/Models/PaymentTransaction';
import RewardServiceAdminClient, { RewardServiceAdminRewardsListRowType } from './RewardServiceAdminClient';
// getRewardsCoins now delegates to RewardServiceAdminClient's own dedicated
// admin/v1/rewards/coins endpoint instead of the customer-facing one.
// import RewardServiceReadClient from './RewardServiceReadClient';
import VoucherMaster from 'App/Models/VoucherMaster';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import { ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Admin from 'App/Models/Admin';
import Utils from 'App/Utils/Utils';
import { SpendVoucherBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { SuccessType } from 'Contracts/types/Core';
import DocumentService from './DocumentService';
import Event from '@ioc:Adonis/Core/Event';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import SpendVoucherCodeQueueLog from 'App/Models/SpendVoucherCodeQueueLog';
import SpendVoucherCodeRow from 'App/Models/SpendVoucherCodeRow';
import Excel from 'exceljs';
import os from 'os';
import path from 'path';
import CustomerSpendVoucherQueueLog from 'App/Models/CustomerSpendVoucherQueueLog';
import CustomerSpendVoucherRow from 'App/Models/CustomerSpendVoucherRow';

export type RewardsCoinsResponseType = {
  customerId: number;
  totalCoins: number;
  coins: number;
  promoCoins: number;
  coinsUsed: number;
  coinsExpired: number;
};

export type RewardsListResponseType = {
  id: number;
  customerId: number;
  voucherId: string;
  voucherDetails: VoucherMaster;
  coins: number;
  amount: number;
  createdAt: DateTime;
  transactionId: number;
  orderId: string;
  modeOfPayment: PaymentChannel;
  transactionStatus: PaymentTransactionStatusEnum;
};

export type ReferralLogsResponseType = {
  id: number;
  refereeId: number;
  fullName: string;
  status: string;
  payout: string;
  registrationDate: DateTime;
  cardIssueDate: DateTime | null;
};

export const spendVoucherCodeLogHeadersMapping: Record<string, string> = {
  voucherId: 'voucherId',
  voucherCode: 'voucherCode',
  vendorName: 'vendorName',
  expiryDate: 'expiryDate',
  success: 'success',
  error: 'error',
  errorDetails: 'errorDetails',
};

export const customerSpendVoucherLogHeadersMapping: Record<string, string> = {
  customerCode: 'customerCode',
  isQualified: 'isQualified',
  voucherId: 'voucherId',
  benefitCode: 'benefitCode',
  success: 'success',
  error: 'error',
  errorDetails: 'errorDetails',
};

class AdminRewardsService {
  // Migrated to novio-reward-service — coinsUsed/coinsExpired now come from
  // reward-service's own live RewardsSummary table instead of novio-api's
  // frozen local copy (the local table stopped receiving writes the moment
  // this domain migrated, so it silently under-reported for any
  // post-migration activity).
  public async getRewardsCoins(customerId: number, adminId?: number): Promise<RewardsCoinsResponseType> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer not found');
    }
    return RewardServiceAdminClient.getRewardsCoins(customer.id, adminId);
  }

  public async getRewardsTransactionHistory(
    customerId: number,
    page: number,
    limit: number,
  ): Promise<SimplePaginatorContract<RewardsTransactionResponseType>> {
    const mobile = await Mobile.findOneBy({ customerId });
    if (!mobile) {
      throw new Error('Customer not found');
    }
    return RewardsService.getRewardsTransactionHistory(mobile, page, limit);
  }

  // Migrated to novio-reward-service — CustomerReward moved there, and
  // reward-service now owns the whole composition (its own CustomerReward
  // data merged with Payment data it fetches from customer-api's
  // payment-api/v1/transactions endpoint). This is a pure delegate.
  public async getRewardsList(
    customerId: number,
    page: number,
    limit: number,
    adminId?: number,
  ): Promise<{ meta: Record<string, unknown>; data: RewardServiceAdminRewardsListRowType[] }> {
    return RewardServiceAdminClient.getRewardsList(customerId, page, limit, adminId);
  }

  public async getCustomerReferralLogs(
    customerId: number,
    page: number,
    limit: number,
  ): Promise<SimplePaginatorContract<ReferralLogsResponseType>> {
    const referralLogs = await ReferralRewardTransaction.query()
      .select([
        ReferralRewardTransaction.queryColumn('id'),
        ReferralRewardTransaction.queryColumn('refereeId'),
        Customer.queryColumn('fullName'),
        Database.raw(`${ReferralRewardTransaction.queryColumn('journeyStatus')} as status`),
        Database.raw(`${ReferralRewardTransaction.queryColumn('status')} as payout`),
        Database.raw(
          `(select ${CustomerRegistration.queryColumn('createdAt')} from ${
            CustomerRegistration.table
          } where ${CustomerRegistration.queryColumn('customerId')} = ${ReferralRewardTransaction.queryColumn(
            'refereeId',
          )} order by ${CustomerRegistration.queryColumn('createdAt')} desc limit 1) as "registrationDate"`,
        ),
        // cardIssueDate
        Database.raw(`CASE 
          WHEN ${SbmCustomerDetail.queryColumn('customerId')} IS NOT NULL THEN ${SbmCustomerDetail.queryColumn(
            'cardIssuedDate',
          )}
          WHEN ${DcbCustomerDetail.queryColumn('customerId')} IS NOT NULL THEN ${DcbCustomerDetail.queryColumn(
            'cardIssuedDate',
          )}
          WHEN ${YesBankCustomerDetail.queryColumn('customerId')} IS NOT NULL THEN ${YesBankCustomerDetail.queryColumn(
            'cardIssuedDate',
          )}
          ELSE NULL
        END as "cardIssueDate"`),
      ])
      .pojo<ReferralLogsResponseType>()
      .where(ReferralRewardTransaction.queryColumn('referrerId'), customerId)
      .andWhere(ReferralRewardTransaction.queryColumn('recipientType'), ReferEarnRecipientEnum.REFERRER)
      .innerJoin(Customer.table, Customer.queryColumn('id'), ReferralRewardTransaction.queryColumn('refereeId'))
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerDetail.queryColumn('customerId'),
        ReferralRewardTransaction.queryColumn('refereeId'),
      )
      .leftJoin(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('customerId'),
        ReferralRewardTransaction.queryColumn('refereeId'),
      )
      .leftJoin(
        YesBankCustomerDetail.table,
        YesBankCustomerDetail.queryColumn('customerId'),
        ReferralRewardTransaction.queryColumn('refereeId'),
      )
      .orderBy(ReferralRewardTransaction.queryColumn('createdAt'), 'desc')
      .paginate(page, limit);

    return referralLogs;
  }

  public async storeSpendVoucherCodes(ctx: HttpContextContract): Promise<SuccessType> {
    const admin = await Admin.find(ctx.auth?.user?.id);
    if (!admin || admin.roleId !== AdminRolesEnum.PRODUCT) {
      throw new UnProcessableException('Unauthorized access');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload a valid file.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `spend-voucher-codes/${fileName}`;

    if (!file?.extname || !['xlsx'].includes(file?.extname)) {
      throw new UnProcessableException('Invalid file format. Please upload a valid xlsx file.');
    }

    const data = {
      request: ctx.request,
      type: SpendVoucherBatchUpdateTypeEnum.SPEND_VOUCHER_CODE,
      fileName,
      filePath,
      user: ctx.auth.user,
      fileExtensions: ['xlsx'],
      doNotDeleteTmpFile: true,
    };

    const document = await DocumentService.uploadFile(data);

    if (!document) {
      throw new UnProcessableException('An error occurred during file upload');
    }

    Event.emit('upload:spend-voucher-codes', {
      documentId: document.id,
      adminId: ctx.auth.user.id,
    });

    return { success: true };
  }

  public async showSpendVoucherCodeLogs(payload: {
    limit?: number;
    page?: number;
  }): Promise<SpendVoucherCodeQueueLog[]> {
    return SpendVoucherCodeQueueLog.query()
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(payload.page || 1, payload.limit);
  }

  public async downloadSpendVoucherCodeDocument(
    spendVoucherCodeLogId: number,
  ): Promise<{ filePath: string; fileName: string }> {
    const spendVoucherCodeQueueLog = await SpendVoucherCodeQueueLog.find(spendVoucherCodeLogId);
    if (!spendVoucherCodeQueueLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!spendVoucherCodeQueueLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const data = await SpendVoucherCodeRow.findManyBy({ logId: spendVoucherCodeQueueLog.id });

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    const spendVoucherCodeLogHeader = [];
    for (const key of Object.keys(spendVoucherCodeLogHeadersMapping)) {
      spendVoucherCodeLogHeader.push({ header: key, key: spendVoucherCodeLogHeadersMapping[key] });
    }
    worksheet.columns = spendVoucherCodeLogHeader;

    data.forEach((values) => {
      worksheet.addRow(values?.toObject());
    });

    const fileName = `Spend_Voucher_Codes_log-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.xlsx`;
    const filePath = path.join(os.tmpdir(), `${fileName}`);
    await workbook.xlsx.writeFile(filePath);

    return {
      filePath,
      fileName,
    };
  }

  public async storeCustomerSpendVouchers(ctx: HttpContextContract): Promise<SuccessType> {
    const admin = await Admin.find(ctx.auth?.user?.id);
    if (!admin || admin.roleId !== AdminRolesEnum.PRODUCT) {
      throw new UnProcessableException('Unauthorized access');
    }

    const file = ctx.request.file('file');
    if (!file) {
      throw new UnProcessableException('Please upload a valid file.');
    }

    if (!file?.extname || !['xlsx'].includes(file?.extname)) {
      throw new UnProcessableException('Invalid file format. Please upload a valid xlsx file.');
    }

    const fileName = `${Utils.uniqueString()}.${file.extname}`;
    const filePath = `customer-spend-vouchers/${fileName}`;

    const data = {
      request: ctx.request,
      type: SpendVoucherBatchUpdateTypeEnum.CUSTOMER_SPEND_VOUCHER,
      fileName,
      filePath,
      user: ctx.auth.user,
      fileExtensions: ['xlsx'],
      doNotDeleteTmpFile: true,
    };

    const document = await DocumentService.uploadFile(data);

    if (!document) {
      throw new UnProcessableException('An error occurred during file upload');
    }

    Event.emit('upload:customer-spend-vouchers', {
      documentId: document.id,
      adminId: ctx.auth.user.id,
    });

    return { success: true };
  }

  public async showCustomerSpendVoucherLogs(payload: {
    limit?: number;
    page?: number;
  }): Promise<CustomerSpendVoucherQueueLog[]> {
    return CustomerSpendVoucherQueueLog.query()
      .preload('admin')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(payload.page || 1, payload.limit);
  }

  public async downloadCustomerSpendVoucherDocument(
    spendVoucherCodeLogId: number,
  ): Promise<{ filePath: string; fileName: string }> {
    const customerSpendVouchersLog = await CustomerSpendVoucherQueueLog.find(spendVoucherCodeLogId);
    if (!customerSpendVouchersLog) {
      throw new UnProcessableException('Log not found');
    }

    if (!customerSpendVouchersLog.isCompleted) {
      throw new UnProcessableException('Cannot download CSV, Data processing is not completed yet.');
    }

    const data = await CustomerSpendVoucherRow.findManyBy({ logId: customerSpendVouchersLog.id });

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    const customerSpendVoucherLogHeader = [];
    for (const key of Object.keys(customerSpendVoucherLogHeadersMapping)) {
      customerSpendVoucherLogHeader.push({ header: key, key: customerSpendVoucherLogHeadersMapping[key] });
    }
    worksheet.columns = customerSpendVoucherLogHeader;

    data.forEach((values) => {
      worksheet.addRow(values?.toObject());
    });

    const fileName = `Customer_Spend_Voucher_log-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}.xlsx`;
    const filePath = path.join(os.tmpdir(), `${fileName}`);
    await workbook.xlsx.writeFile(filePath);

    return {
      filePath,
      fileName,
    };
  }
}

export default new AdminRewardsService();
