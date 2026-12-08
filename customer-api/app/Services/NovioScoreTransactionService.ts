import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import NovioScorePlan from 'App/Models/NovioScorePlan';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import PaymentGateway from './PaymentGateway';
import { AirpayScreenEnum, AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { ModelAttributes, ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { CustomerScreenEnum, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import Customer from 'App/Models/Customer';
import { OrderConfirmationResponseDataType } from 'App/Libraries/Airpay/OrderConfirmation';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';
import { DateTime } from 'luxon';
import Mobile from 'App/Models/Mobile';
import {
  NovioScorePlanTypeEnum,
  NovioScorePlanStatusEnum,
  NovioScorePlanPurchaseFailedRemark,
  NovioScoreTransactionHistoryStatusEnum,
} from 'Contracts/enums/NovioScore';
import CustomerService from './CustomerService';
import { RewardRefundStatus } from 'Contracts/enums/Vouchers';
import { NovioScoreRefundStatusResponseType } from 'Contracts/types/NovioScore';
import Database, { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { NovioScoreTransactionHistoryType } from 'Contracts/types/NovioScore';
import PaymentStatusQueue from 'App/Queues/PaymentStatusQueue';
import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import BureauApiService from 'App/Libraries/BureauApiService';
import NovioScoreService from './NovioScoreService';

export type PurchaseNovioScorePlanPayloadType = {
  planType: NovioScorePlanTypeEnum;
};

export type PurchaseNovioScorePlanResponseType = {
  customerCreditScorePlan: string;
  isPlanAssigned?: boolean;
  initiateTransaction?: boolean;
  initiateTransactionData?: Record<string, unknown>;
  action: { screen: AirpayScreenEnum | CustomerScreenEnum };
};

export type NovioScoreTransactionStatusResponseType = {
  transactionId: number;
  amount: number;
  paymentStatus: PaymentTransactionStatusEnum;
  assignmentStatus: NovioScorePlanStatusEnum | null;
  screen: CustomerScreenEnum | null;
  airpayId?: number;
  customerCreditScorePlan: NovioScorePlanTypeEnum;
  paymentGatewayTransactionId?: string | number;
};

class NovioScoreTransactionService {
  public async purchasePlan(
    customer: Customer,
    novioScorePlan: NovioScorePlan,
    appVersion?: string,
  ): Promise<PurchaseNovioScorePlanResponseType> {
    const paymentInitiateResult = await PaymentGateway.initiateTransaction(
      {
        customer,
        productType: AirpayTransactionProductTypeEnum.NOVIO_SCORE,
        novioScorePlan: novioScorePlan.toObject() as ModelAttributes<NovioScorePlan>,
      },
      appVersion,
    );

    const paymentTransaction = await PaymentTransaction.findOneBy({
      orderId: PaymentGateway.getOrderId(paymentInitiateResult),
    });

    await CustomerNovioScorePlan.validateCreate({
      customerId: customer.id,
      planType: novioScorePlan.type,
      status: NovioScorePlanStatusEnum.IN_PROGRESS,
      amount: novioScorePlan.discountedRate,
      transactionId: paymentTransaction?.id,
      meta: {
        planDetails: novioScorePlan?.toObject() as ModelAttributes<NovioScorePlan>,
      },
    });

    await CustomerService.createCustomerTimeline({
      customerId: customer.id,
      status: TimelineStatusEnum.NOVIO_SCORE_PLAN_TRANSACTION_INITIATED,
      planType: novioScorePlan.type,
    });

    return {
      customerCreditScorePlan: novioScorePlan.type,
      initiateTransaction: true,
      ...paymentInitiateResult,
      action: { screen: AirpayScreenEnum.PAYMENT_GATEWAY_SCREEN },
    };
  }

  public async getTransactionStatus(
    authUser: Mobile,
    { orderId }: { orderId: string },
  ): Promise<NovioScoreTransactionStatusResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const paymentTransaction = await PaymentTransaction.query().where({ orderId, customerId: customer.id }).first();

    if (!paymentTransaction) {
      throw new UnProcessableException('No transaction found.');
    }

    if (!paymentTransaction.meta?.redirectedDate) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        redirectedDate: DateTime.now(),
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          meta: paymentTransactionMeta,
        },
      );
    }

    await paymentTransaction.refresh();

    await PaymentGateway.checkPaymentStatus(paymentTransaction);

    await paymentTransaction.refresh();

    const customerPlan = await CustomerNovioScorePlan.query()
      .where({ customerId: customer.id, transactionId: paymentTransaction.id })
      .first();

    if (!customerPlan) {
      throw new UnProcessableException('No transaction found.');
    }

    return {
      transactionId: paymentTransaction.id,
      amount: paymentTransaction.amount,
      paymentStatus: paymentTransaction.transactionStatus,
      assignmentStatus: customerPlan.status,
      customerCreditScorePlan: customerPlan.planType,
      screen: CustomerScreenEnum.CREDIT_SCORE_SCREEN,
      ...PaymentGateway.getPaymentGatewayTransactionId(paymentTransaction),
    };
  }

  public async cancelNovioScoreTransaction(transactionId: number): Promise<void> {
    const customerPlan = await CustomerNovioScorePlan.findOneBy({ transactionId });

    if (!customerPlan) {
      return;
    }

    customerPlan.status = NovioScorePlanStatusEnum.FAILED;
    customerPlan.remark = NovioScorePlanPurchaseFailedRemark.PAYMENT_CANCELLED;
    await customerPlan.save();

    // Get credit score for event
    const bureauSummary = await BureauApiService.getBureauSummary(customerPlan.customerId);
    const creditScore = bureauSummary?.bureauSummary?.score || 0;

    const eventPayload = {
      customerId: customerPlan.customerId,
      creditScore,
      planType: customerPlan.planType,
    };
    // Emit payment failed events
    Event.emit('clevertap:ns_payment_failed', {
      ...eventPayload,
      step: CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_FAILED,
    });
    Event.emit('mixpanel:ns_payment_failed', {
      ...eventPayload,
      step: MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_FAILED,
    });
  }

  public async initiateNovioScoreTransactionRefund(data: {
    customerId: number;
    transactionId: number;
    response?: Record<string, unknown>;
    refundReason?: string;
  }): Promise<NovioScoreRefundStatusResponseType> {
    const customer = await Customer.findOneBy({ id: data.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    const paymentTransaction = await PaymentTransaction.findOneBy({ id: data.transactionId });
    if (!paymentTransaction) {
      throw new UnProcessableException('Transaction not found');
    }

    const customerPlan = await CustomerNovioScorePlan.findOneBy({ transactionId: paymentTransaction.id });

    if (paymentTransaction.isRefunded) {
      return {
        transactionId: paymentTransaction.id,
        planType: customerPlan?.planType,
        amount: paymentTransaction.amount,
        refundStatus:
          paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.REFUND
            ? RewardRefundStatus.SUCCESS
            : RewardRefundStatus.INITIATED,
        refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
      };
    }

    if (customerPlan?.status === NovioScorePlanStatusEnum.ACTIVE) {
      throw new UnProcessableException('Refund is not allowed for active plans');
    }

    await PaymentGateway.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);
    const callbackResponse = data?.response || {};
    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      refundInitiationDate: DateTime.now(),
      ...callbackResponse,
      ...(data.refundReason ? { remark: data.refundReason } : {}),
    });

    await Promise.all([
      PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          meta: paymentTransactionMeta,
          transactionStatus: PaymentTransactionStatusEnum.REFUND_INITIATED,
        },
      ),
      customerPlan
        ? CustomerNovioScorePlan.updateOneBy(
            { transactionId: paymentTransaction.id },
            { status: NovioScorePlanStatusEnum.REFUND_INITIATED },
          )
        : Promise.resolve(),
    ]);

    await paymentTransaction.refresh();

    return {
      transactionId: paymentTransaction.id,
      planType: customerPlan?.planType,
      amount: paymentTransaction.amount,
      refundStatus: RewardRefundStatus.INITIATED,
      refundInitiationDate: paymentTransaction.meta?.refundInitiationDate as DateTime,
    };
  }

  public async handleNovioScorePlanAssignmentAndPaymentStatusEvent({
    paymentTransaction,
    status,
  }: {
    paymentTransaction: PaymentTransaction;
    status: PaymentTransactionStatusEnum;
    airpayResponse?: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
  }): Promise<void> {
    if (status === PaymentTransactionStatusEnum.SUCCESS) {
      const customer = await CustomerService.getCustomer({ customerId: paymentTransaction.customerId });
      const paymentTransactionId = paymentTransaction.id;

      const selectedPlan = await CustomerNovioScorePlan.findOneBy({
        customerId: customer.id,
        transactionId: paymentTransactionId,
        status: NovioScorePlanStatusEnum.IN_PROGRESS,
      });

      if (!selectedPlan) {
        return;
      }

      // Get credit score for event
      const bureauSummaryResponse = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
      const creditScore = bureauSummaryResponse?.bureauSummary?.score || 0;
      const eventPayload = {
        customerId: customer.id,
        creditScore,
        planType: selectedPlan.planType,
        amount: paymentTransaction.amount,
      };
      // Emit payment initiated events
      Event.emit('clevertap:ns_payment_success', {
        ...eventPayload,
        step: CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_SUCCESS,
      });
      Event.emit('mixpanel:ns_payment_success', {
        ...eventPayload,
        step: MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_SUCCESS,
      });
      await NovioScoreService.handleNovioScorePlanAssignment(customer, selectedPlan);
    }
  }

  public async getNovioScoreTransactionHistory(
    authUser: Mobile,
    page: number,
    limit: number,
    status?: NovioScoreTransactionHistoryStatusEnum,
  ): Promise<SimplePaginatorContract<NovioScoreTransactionHistoryType>> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const novioScoreTransactions = await CustomerNovioScorePlan.query()
      .pojo<NovioScoreTransactionHistoryType>()
      .select([
        CustomerNovioScorePlan.queryColumn('customerId'),
        CustomerNovioScorePlan.queryColumn('transactionId'),
        `${CustomerNovioScorePlan.queryColumn('transactionId')} as airpayTransactionId`,
        CustomerNovioScorePlan.queryColumn('amount'),
        CustomerNovioScorePlan.queryColumn('meta'),
        CustomerNovioScorePlan.queryColumn('planType'),
        CustomerNovioScorePlan.queryColumn('startDate'),
        CustomerNovioScorePlan.queryColumn('endDate'),
        CustomerNovioScorePlan.queryColumn('remark'),
        CustomerNovioScorePlan.queryColumn('status'),
        CustomerNovioScorePlan.queryColumn('createdAt'),
        Database.raw(`meta->'planDetails'->>'name' AS "planName"`),
      ])
      .where(CustomerNovioScorePlan.queryColumn('customerId'), customer.id)
      .if(status, (ifQuery) => {
        this.novioScoreTransactionHistoryQueryCondition(ifQuery, status);
      })
      .orderBy(CustomerNovioScorePlan.queryColumn('updatedAt'), 'desc')
      .paginate(page || 1, limit || 20);

    const transactions = novioScoreTransactions.all();

    // Collect airpay transaction IDs for in-progress transactions
    const inProgressPaymentTransactionIds = transactions
      .filter((transaction) => transaction.status === NovioScorePlanStatusEnum.IN_PROGRESS && transaction.transactionId)
      .map((transaction) => transaction.transactionId);

    // Batch fetch all airpay transactions in a single query
    if (inProgressPaymentTransactionIds.length > 0) {
      const paymentTransactions = await PaymentTransaction.query().whereIn('id', inProgressPaymentTransactionIds);

      // Send all queue messages in parallel
      await Promise.all(
        paymentTransactions.map((paymentTransaction) =>
          PaymentStatusQueue.send({
            transactionId: paymentTransaction.id,
            status: paymentTransaction.transactionStatus,
            paymentGateway: paymentTransaction.paymentGateway,
          }),
        ),
      );
    }

    return new SimplePaginator(
      novioScoreTransactions.total,
      novioScoreTransactions.perPage,
      novioScoreTransactions.currentPage,
      ...transactions,
    );
  }

  private novioScoreTransactionHistoryQueryCondition(
    andWhere: ModelQueryBuilderContract<typeof CustomerNovioScorePlan, NovioScoreTransactionHistoryType>,
    status?: NovioScoreTransactionHistoryStatusEnum,
  ): ModelQueryBuilderContract<typeof CustomerNovioScorePlan, NovioScoreTransactionHistoryType> {
    switch (status) {
      case NovioScoreTransactionHistoryStatusEnum.IN_PROGRESS:
        andWhere.where(CustomerNovioScorePlan.queryColumn('status'), NovioScorePlanStatusEnum.IN_PROGRESS);
        break;
      case NovioScoreTransactionHistoryStatusEnum.FAILED:
        andWhere.where(CustomerNovioScorePlan.queryColumn('status'), NovioScorePlanStatusEnum.FAILED);
        break;
      case NovioScoreTransactionHistoryStatusEnum.REFUND:
        andWhere.whereIn(CustomerNovioScorePlan.queryColumn('status'), [
          NovioScorePlanStatusEnum.REFUNDED,
          NovioScorePlanStatusEnum.REFUND_INITIATED,
        ]);
        break;
      case NovioScoreTransactionHistoryStatusEnum.SUCCESS:
        andWhere.whereIn(CustomerNovioScorePlan.queryColumn('status'), [
          NovioScorePlanStatusEnum.ACTIVE,
          NovioScorePlanStatusEnum.EXPIRED,
        ]);
        break;
    }
    return andWhere;
  }
}

export default new NovioScoreTransactionService();
