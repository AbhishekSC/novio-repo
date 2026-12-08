import UpiTransaction from 'App/Models/UpiTransaction';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import {
  OliveUpiActionWebhookPayloadType,
  OliveUpiCustomerOnboardingWebhookPayloadType,
  OliveUpiProfileVpaWebhookPayloadType,
  OliveUpiWebhookPayloadType,
} from 'Contracts/types/OliveUpi';
import { DateTime } from 'luxon';
import {
  OliveUpiApiFeatureEnum,
  OliveUpiApiSubFeatureEnum,
  OliveUpiTransactionSubTypeEnum,
  OliveUpiUrlTypeEnum,
  OliveUpiWebhookLogApiTypeEnum,
  OliveUpiWebhookLogStatusEnum,
  OliveUpiWebhookLogTransactionTypeEnum,
  OliveUserTransactionType,
} from 'Contracts/enums/OliveUpi';
import { OliveUpiNotificationModeEnum, OliveUpiNotificationTemplateEnum } from 'Contracts/enums/NotificationEnum';
import { CustomerScreenEnum, NovioLenderEnum } from 'Contracts/enums/Customer';
import NotificationQueue, {
  NotificationQueueOptions,
  OliveNotificationPriorityEnum,
} from 'App/Queues/NotificationQueue';
import CustomerDevice from 'App/Models/CustomerDevice';

import {
  CO_BRAND_P2M_NOVIO_COIN_PERCENTAGE,
  CoBrandCardsBinList,
  ExclusionP2MCardsMccList,
  P2M_NOVIO_COIN_PERCENTAGE,
  P2P_NOVIO_COIN_PERCENTAGE,
  UPI_NOVIO_COIN_P2M_DAY_LIMIT,
  UPI_NOVIO_COIN_P2P_DAY_LIMIT,
} from 'Contracts/constants/Rewards';
import RewardServiceUpiEarnForwardProducer from 'App/Kafka/Producers/RewardServiceUpiEarnForwardProducer';
import { CountType } from 'Contracts/types/Core';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import Customer from 'App/Models/Customer';
import CustomerService from './CustomerService';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import { NovioCardBins } from 'Contracts/constants/NovioCardBins';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from './MonitoringService';
import { RewardsTransactionPurposeEnum } from 'Contracts/enums/Rewards';

type UrlSegmentList = string[];

type NotificationContext = {
  tx: UpiTransaction;
  api: string;
  transactionType?: string;
  urlSegments: UrlSegmentList;
  channelId: string;
};

type NotificationExecutor = (options: {
  template: OliveUpiNotificationTemplateEnum;
  params: NotificationQueueOptions['params'];
}) => Promise<void>;

type NotificationRule = {
  canHandle: (context: NotificationContext) => boolean;
  execute: (context: NotificationContext, notify: NotificationExecutor) => Promise<void>;
};

type RewardTypeContext = {
  response: OliveUpiActionWebhookPayloadType;
  mcc: string;
  isCardIssued: boolean;
  isCardBindWithCoBrand: boolean;
  isCardMatched: boolean;
};

type RewardTypeRule = {
  canHandle: (context: RewardTypeContext) => boolean;
  rewardType: OliveUserTransactionType;
};

class UpiTransactionService {
  private readonly collectRequestExcludedApis: OliveUpiWebhookLogApiTypeEnum[] = [
    OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
    OliveUpiWebhookLogApiTypeEnum.RESP_PAY,
  ];

  private readonly mandateResponseTransactionTypes: OliveUpiWebhookLogTransactionTypeEnum[] = [
    OliveUpiWebhookLogTransactionTypeEnum.CREATE,
    OliveUpiWebhookLogTransactionTypeEnum.UPDATE,
    OliveUpiWebhookLogTransactionTypeEnum.REVOKE,
    OliveUpiWebhookLogTransactionTypeEnum.PAUSE,
    OliveUpiWebhookLogTransactionTypeEnum.UNPAUSE,
  ];

  private readonly upiLitePurposeCodes = ['41', '42', '71', '82'];

  private readonly autopayFailureExcludedPurposeCodes = ['14', '41', '42', '71', '82'];

  private readonly notificationRules: NotificationRule[] = [
    {
      canHandle: ({ transactionType, api, urlSegments }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        !this.collectRequestExcludedApis.includes(api as OliveUpiWebhookLogApiTypeEnum) &&
        this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.COLLECT),
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        const mode = tx.seqNum === '1' ? OliveUpiNotificationModeEnum.MANDATES : OliveUpiNotificationModeEnum.COLLECT;

        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_COLLECT_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode,
            channelId,
            recipientDetails: tx.payeeName,
            amount: tx.amount,
            priority: OliveNotificationPriorityEnum.HIGH,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType, urlSegments }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
        tx.purposeCode === '14' &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_RECURRING_AUTOPAY_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payerName,
            priority: OliveNotificationPriorityEnum.HIGH,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType, urlSegments }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
        tx.purposeCode !== '14' &&
        tx.initmode === '11' &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_ONETIME_AUTOPAY_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payerName,
            priority: OliveNotificationPriorityEnum.HIGH,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE &&
        tx.tranType === OliveUpiWebhookLogTransactionTypeEnum.CREATE &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payeeName,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE &&
        tx.tranType === OliveUpiWebhookLogTransactionTypeEnum.UPDATE &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_UPDATE_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payeeName,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_MANDATE &&
        this.mandateResponseTransactionTypes.includes(tx.tranType as OliveUpiWebhookLogTransactionTypeEnum) &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId, transactionType }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REVOKE_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            channelId,
            recipientDetails: tx.payerName,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            status: transactionType,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.REQ_MANDATE_CONFIRMATION &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.CREATE &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId, transactionType }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REVOKE_REQUEST_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            channelId,
            recipientDetails: tx.payerName,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            status: transactionType,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
        tx.purposeCode === '14',
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_SUCCESS_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payerName,
            priority: OliveNotificationPriorityEnum.HIGH,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        tx.purposeCode !== '14' &&
        tx.initmode === '11' &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_ONE_TIME_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payerName,
            priority: OliveNotificationPriorityEnum.HIGH,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        ((tx.result === OliveUpiWebhookLogStatusEnum.PENDING &&
          !this.autopayFailureExcludedPurposeCodes.includes(tx.purposeCode) &&
          tx.initmode === '11') ||
          (tx.result === OliveUpiWebhookLogStatusEnum.FAILURE && tx.purposeCode === '14')),
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_FAILURE_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            recipientDetails: tx.payerName,
            result: tx.result,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_COMPLAINT &&
        [OliveUpiWebhookLogTransactionTypeEnum.COLLECT, OliveUpiWebhookLogTransactionTypeEnum.PAYMENT].includes(
          tx.tranType as OliveUpiWebhookLogTransactionTypeEnum,
        ) &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_COMPLAINT_RESOLVED_TEMPLATE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.COMPLAINT,
            channelId,
            transactionId: tx.transactionId,
            resolution: tx.adjRemarks,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE_CUSTOMER &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS,
      execute: async ({ tx, channelId }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_PRE_DEBIT_MANDATE_REMINDER,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.MANDATES,
            channelId,
            transactionId: tx.transactionId,
            amount: tx.amount,
            mandateName: tx.payeeName,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
    {
      canHandle: ({ tx, api, transactionType }): boolean =>
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        tx.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
        this.upiLitePurposeCodes.includes(tx.purposeCode),
      execute: async ({ tx }, notify): Promise<void> => {
        await notify({
          template: OliveUpiNotificationTemplateEnum.OLIVE_UPI_LITE_PAYMENT_CONFIRMATION_TEMPLETE,
          params: {
            screen: CustomerScreenEnum.OLIVE_INITIALIZATION_SCREEN,
            mode: OliveUpiNotificationModeEnum.TRANSACTION_HISTORY,
            channelId: 'fcm',
            result: tx.result,
            amount: tx.amount,
            priority: OliveNotificationPriorityEnum.NORMAL,
          },
        });
      },
    },
  ];

  private readonly rewardTypeRules: RewardTypeRule[] = [
    {
      canHandle: ({ isCardBindWithCoBrand, isCardIssued, isCardMatched }): boolean =>
        isCardBindWithCoBrand && isCardIssued && isCardMatched,
      rewardType: OliveUserTransactionType.CO_BRAND_P2M,
    },
    {
      canHandle: ({ response }): boolean => response.purpose === '00' && response.payeeInfo?.code === '0000',
      rewardType: OliveUserTransactionType.P2P,
    },
    {
      canHandle: ({ mcc }): boolean => !ExclusionP2MCardsMccList.includes(mcc),
      rewardType: OliveUserTransactionType.P2M,
    },
  ];

  public async storeFromWebhookLog({
    oliveUpiWebhookLog,
    response,
    url,
    customerId,
  }: {
    oliveUpiWebhookLog: OliveUpiWebhookLog;
    response: OliveUpiWebhookPayloadType;
    url: string;
    customerId: number;
  }): Promise<UpiTransaction> {
    const urlSegments = this.getUrlSegments(url);
    const isOnboarding = this.hasUrlSegment(urlSegments, 'partnerbankonboarded');
    const isProfileVpa = this.hasUrlSegment(urlSegments, 'profilevpa');

    if (isOnboarding) {
      return this.storeOnboardingTransaction(
        oliveUpiWebhookLog,
        customerId,
        response as OliveUpiCustomerOnboardingWebhookPayloadType,
        url,
      );
    }
    if (isProfileVpa) {
      return this.storeProfileVpaTransaction(
        oliveUpiWebhookLog,
        customerId,
        response as OliveUpiProfileVpaWebhookPayloadType,
        url,
      );
    }
    return this.storeActionTransaction(
      oliveUpiWebhookLog,
      customerId,
      response as OliveUpiActionWebhookPayloadType,
      url,
    );
  }

  public async getCoBrandCard(
    customerId: number,
    accountNumber?: string,
    accountType?: string,
  ): Promise<string | null> {
    if (accountType?.toLowerCase() !== 'credit') {
      return null;
    }
    if (!accountNumber) {
      return null;
    }
    const [customerSbmSummaries, customerDcbSummaries, iobCustomerDetail] = await Promise.all([
      CustomerSbmSummary.findOneBy({ customerId, cardClosed: false }),
      CustomerDcbSummary.findOneBy({ customerId, cardClosed: false }),
      IobCustomerDetail.findOneBy({ customerId, cardIssued: true }),
    ]);

    if (
      customerSbmSummaries?.cardLastFourDigits &&
      NovioCardBins[NovioLenderEnum.SBM]?.some((bin) => accountNumber?.startsWith(bin)) &&
      accountNumber.endsWith(customerSbmSummaries?.cardLastFourDigits?.slice(-2))
    ) {
      return NovioLenderEnum.SBM;
    }
    if (
      customerDcbSummaries?.cardLastFourDigits &&
      NovioCardBins[NovioLenderEnum.DCB]?.some((bin) => accountNumber?.startsWith(bin)) &&
      accountNumber.endsWith(customerDcbSummaries?.cardLastFourDigits?.slice(-2))
    ) {
      return NovioLenderEnum.DCB;
    }
    if (iobCustomerDetail && NovioCardBins[NovioLenderEnum.IOB]?.some((bin) => accountNumber?.startsWith(bin))) {
      return NovioLenderEnum.IOB;
    }
    return null;
  }

  private async isFirstAccountLinked(
    customerId: number,
    response: OliveUpiCustomerOnboardingWebhookPayloadType,
  ): Promise<boolean> {
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .andWhere(UpiTransaction.columnName('apiSubFeature'), OliveUpiApiSubFeatureEnum.PARTNER_ONBOARDING)
      .andWhere(UpiTransaction.columnName('timestamp'), '<', response.timeStamp)
      .count('* as count')
      .pojo<CountType>();

    return count === 0 ? true : false;
  }

  private getPayerInfo(response: OliveUpiActionWebhookPayloadType): Record<string, unknown> {
    return {
      payerVpa: response.payerInfo?.vpa,
      payerIfsc: response.payerInfo?.ifsc,
      payerAccountType: response.payerInfo?.accounttype,
      payerMobile: response.payerInfo?.mobilenumber,
      payerAccountNumber: response.payerInfo?.accountnumber,
      payerMcc: response.payerInfo?.code,
      payerName: response.payerInfo?.name,
    };
  }

  private getPayeeInfo(response: OliveUpiActionWebhookPayloadType): Record<string, unknown> {
    return {
      payeeVpa: response.payeeInfo?.vpa,
      payeeIfsc: response.payeeInfo?.ifsc,
      payeeAccountType: response.payeeInfo?.accounttype,
      payeeMobile: response.payeeInfo?.mobilenumber,
      payeeAccountNumber: response.payeeInfo?.accountnumber,
      payeeMcc: response.payeeInfo?.code,
      payeeName: response.payeeInfo?.name,
    };
  }

  private getMandateInfo(response: OliveUpiActionWebhookPayloadType): Record<string, unknown> {
    return {
      mandateUmn: response.mandateInfo?.umn,
      mandateName: response.mandateInfo?.mandateName,
      mandateType: response.mandateInfo?.mandateType,
      recurrence: response.mandateInfo?.reccurencePattren,
      validityStart: response.mandateInfo?.validityStart,
      validityEnd: response.mandateInfo?.validityEnd,
      amountRule: response.mandateInfo?.amountrule,
      amountRuleValue: response.mandateInfo?.amountrulevalue,
      seqNum: response.mandateInfo?.seqNum,
      initiatedBy: response.mandateInfo?.initiatedBy,
      blockFund: response.mandateInfo?.blockfund,
      ruleType: response.mandateInfo?.ruletype,
      ruleValue: response.mandateInfo?.rulevalue,
      shareToPayee: response.mandateInfo?.sharetopayee,
    };
  }

  private getComplaintInfo(response: OliveUpiActionWebhookPayloadType): Record<string, unknown> {
    return {
      adjCode: response.complaintInfo?.adjCode,
      adjFlag: response.complaintInfo?.adjFlag,
      adjRemarks: response.complaintInfo?.adjRemarks,
      complaintResolved: response.complaintInfo?.complaintResolved,
    };
  }

  private async getIsFirstUpiPaymentTransaction(
    customerId: number,
    response: OliveUpiActionWebhookPayloadType,
  ): Promise<boolean> {
    const api = response?.api?.toLowerCase() as OliveUpiWebhookLogApiTypeEnum;
    if (response.subType !== OliveUpiTransactionSubTypeEnum.DEBIT || api !== OliveUpiWebhookLogApiTypeEnum.RESP_PAY) {
      return false;
    }
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where(UpiTransaction.columnName('novioId'), response.partnerCustId)
      .where(UpiTransaction.columnName('subType'), OliveUpiTransactionSubTypeEnum.DEBIT)
      .where(UpiTransaction.columnName('result'), OliveUpiWebhookLogStatusEnum.SUCCESS)
      .where(UpiTransaction.columnName('api'), OliveUpiWebhookLogApiTypeEnum.RESP_PAY)
      .pojo<CountType>()
      .count('* as count');

    return count === 0 ? true : false;
  }

  private async getIsFirstNovioCreditTransaction(
    customerId: number,
    response: OliveUpiActionWebhookPayloadType,
  ): Promise<boolean> {
    const isNovioCardTxn = (await this.getCoBrandCard(
      customerId,
      response?.payerInfo?.accountnumber,
      response?.payerInfo?.accounttype,
    ))
      ? true
      : false;
    const api = response?.api?.toLowerCase() as OliveUpiWebhookLogApiTypeEnum;
    if (!isNovioCardTxn || api !== OliveUpiWebhookLogApiTypeEnum.RESP_PAY) {
      return false;
    }
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where(UpiTransaction.columnName('novioId'), response.partnerCustId)
      .where(UpiTransaction.columnName('subType'), OliveUpiTransactionSubTypeEnum.CREDIT)
      .where(UpiTransaction.columnName('result'), OliveUpiWebhookLogStatusEnum.SUCCESS)
      .where(UpiTransaction.columnName('api'), OliveUpiWebhookLogApiTypeEnum.RESP_PAY)
      .pojo<CountType>()
      .count('* as count');

    return count === 0 ? true : false;
  }

  private async storeOnboardingTransaction(
    oliveUpiWebhookLog: OliveUpiWebhookLog,
    customerId: number,
    response: OliveUpiCustomerOnboardingWebhookPayloadType,
    url: string,
  ): Promise<UpiTransaction> {
    return UpiTransaction.validateCreate({
      customerId: customerId,
      oliveUpiWebhookLogId: oliveUpiWebhookLog.id,
      url,
      apiFeature: OliveUpiApiFeatureEnum.ACCOUNT_LINKED,
      apiSubFeature: OliveUpiApiSubFeatureEnum.PARTNER_ONBOARDING,
      novioId: response.partnerCustId,
      transactionId: oliveUpiWebhookLog.transactionId,
      accountType: response.acType,
      profileVpa: response.vpa,
      bankPartner: this.getPartnerBank(response),
      isNovioCardLinked: (await this.getCoBrandCard(customerId, response.accountnumber, response.acType)) !== null,
      novioCardIssuer: await this.getCoBrandCard(customerId, response.accountnumber, response.acType),
      isFirstAccountLinked: await this.isFirstAccountLinked(customerId, response),
      name: response.name,
      mobile: response.mobilenumber,
      accountNumber: response.accountnumber,
      accountLinkType: this.getAccountLinkingStatus(response.acType),
      bankIfsc: response.ifsc,
      bankName: response.bankname,
      timestamp: response?.timeStamp
        ? DateTime.fromJSDate(new Date(response.timeStamp)).isValid
          ? DateTime.fromJSDate(new Date(response.timeStamp))
          : DateTime.now()
        : DateTime.now(),
    });
  }

  private async storeProfileVpaTransaction(
    oliveUpiWebhookLog: OliveUpiWebhookLog,
    customerId: number,
    response: OliveUpiProfileVpaWebhookPayloadType,
    url: string,
  ): Promise<UpiTransaction> {
    return UpiTransaction.validateCreate({
      customerId: customerId,
      oliveUpiWebhookLogId: oliveUpiWebhookLog.id,
      url,
      apiFeature: OliveUpiApiFeatureEnum.VPA_UPDATED,
      apiSubFeature: OliveUpiApiSubFeatureEnum.VPA_PROFILE,
      novioId: response.partnerCustId,
      transactionId: oliveUpiWebhookLog.transactionId,
      profileVpa: response.profileVpa,
      vpaHandle: response.vpa,
      bankPartner: this.getPartnerBank(response),
      accountLinkType: this.getAccountLinkingStatus(response.actype),
      isNovioCardLinked: (await this.getCoBrandCard(customerId, response.accountNumber, response.actype)) !== null,
      novioCardIssuer: await this.getCoBrandCard(customerId, response.accountNumber, response.actype),
      name: response.name,
      mobile: response.mobileNumber,
      accountNumber: response.accountNumber,
      bankIfsc: response.ifsc,
      accountType: response.actype,
    });
  }

  private async storeActionTransaction(
    oliveUpiWebhookLog: OliveUpiWebhookLog,
    customerId: number,
    response: OliveUpiActionWebhookPayloadType,
    url: string,
  ): Promise<UpiTransaction> {
    const { apiFeature, apiSubFeature } = this.resolveApiFeature(response, url);

    const dataPayload = {
      ...this.getPayerInfo(response),
      ...this.getPayeeInfo(response),
      ...this.getMandateInfo(response),
      ...this.getComplaintInfo(response),
    };

    return UpiTransaction.validateCreate({
      customerId: customerId,
      oliveUpiWebhookLogId: oliveUpiWebhookLog.id,
      url,
      transactionId: oliveUpiWebhookLog.transactionId,
      novioId: response.partnerCustId,
      apiFeature: apiFeature,
      apiSubFeature: apiSubFeature,
      txnId: response.txnId,
      rrn: response.rrn,
      timestamp: response.timeStamp ? DateTime.fromJSDate(new Date(response.timeStamp as string)) : DateTime.now(),
      refUrl: response.refUrl,
      novioCardIssuer: await this.getCoBrandCard(
        customerId,
        response?.payerInfo?.accountnumber,
        response?.payerInfo?.accounttype,
      ),

      api: response.api,
      prodType: response.prodType,
      amount: response.amount,
      result: response.result,
      remarks: response.remarks,
      errorMessage: response.result === OliveUpiWebhookLogStatusEnum.FAILURE ? response.msg : '',
      errorCode: response.result === OliveUpiWebhookLogStatusEnum.FAILURE ? response.code : '',
      orderId: response.orderId,

      apiType: response.api ? response.api.toLowerCase() : '',
      subType: response.subType,
      tranType: response.tranType,
      purposeCode: response.purpose,
      initmode: response.initmode,
      expiryTime: response.expiryTime,

      code: response.code,
      ...dataPayload,
      txnDirection: response.subType === OliveUpiTransactionSubTypeEnum.DEBIT ? 'OUTWARD' : 'INWARD',
      paymentType: response?.payeeInfo?.code === '0000' ? 'P2P' : 'P2M',

      isUpiLitePayment: '44' === response.purpose,
      liteSubType: this.getLiteSubType(response),
      isNovioCardTxn: (await this.getCoBrandCard(
        customerId,
        response?.payerInfo?.accountnumber,
        response?.payerInfo?.accounttype,
      ))
        ? true
        : false,
      mandateStage: this.getMandateStage(url, response),

      isFirstUpiPayment: await this.getIsFirstUpiPaymentTransaction(customerId, response),
      isFirstNovioCreditTransaction: await this.getIsFirstNovioCreditTransaction(customerId, response),
      collectStatus: this.getCollectStatus(url, response),
    });
  }

  private getCollectStatus(url: string, response: OliveUpiActionWebhookPayloadType): string {
    const urlSegments = this.getUrlSegments(url);
    const api = response?.api?.toLowerCase() as OliveUpiWebhookLogApiTypeEnum;
    switch (true) {
      case this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.COLLECT) &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS:
        return 'RECEIVED';
      case this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        response.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
        response.result === OliveUpiWebhookLogStatusEnum.SUCCESS:
        return 'APPROVED';
      case this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        response.result === OliveUpiWebhookLogStatusEnum.FAILURE:
        return 'REJECTED';
      case response.expiryTime &&
        DateTime.fromJSDate(new Date(response.expiryTime)).isValid &&
        DateTime.fromJSDate(new Date(response.expiryTime)).diffNow().as('seconds') < 0:
        return 'EXPIRED';
      default:
        return 'UNKNOWN';
    }
  }

  public getMandateStage(url: string, response: OliveUpiActionWebhookPayloadType): string {
    const urlSegments = this.getUrlSegments(url);
    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.APPROVE_MANDATE)) {
      return 'Step 1: PIN Auth';
    }
    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.MANDATE_CONFIRMATION)) {
      return 'Step 2: NPCI Confirmed';
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.RESPONSE_MANDATE) &&
      response.tranType === OliveUpiWebhookLogTransactionTypeEnum.CREATE
    ) {
      return 'Step 3: Bank Active';
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.RESPONSE_MANDATE) &&
      response.tranType === OliveUpiWebhookLogTransactionTypeEnum.REVOKE
    ) {
      return 'Revoked';
    }
    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.REQ_AUTH_VAL_CUST)) {
      return 'Pre-Debit Notification';
    }
    return 'Unknown';
  }

  public getAccountLinkingStatus(actype: string): string {
    if (actype === 'SAVINGS') {
      return 'Bank Account';
    }
    if (actype === 'CREDIT') {
      return 'Credit Card';
    }
    if (actype === 'CURRENT') {
      return 'Current Account';
    }
    return 'Unknown';
  }

  public getLiteSubType(response: OliveUpiActionWebhookPayloadType): string {
    if (response.purpose === '41') {
      return 'UPI Lite Activation';
    }
    if (response.purpose === '42') {
      return 'UPI Lite Top-Up';
    }
    if (response.purpose === '43') {
      return 'UPI Lite deactivated';
    }
    if (response.purpose === '44') {
      return 'UPI Lite Payment';
    }
    if (response.purpose === '46') {
      return 'UPI Lite transfer out';
    }
    return 'Unknown';
  }

  public getPartnerBank(
    response: OliveUpiCustomerOnboardingWebhookPayloadType | OliveUpiProfileVpaWebhookPayloadType,
  ): string {
    if (response.ifsc.startsWith('STCB')) {
      return 'SBM';
    }
    if (response.ifsc.startsWith('DCBL')) {
      return 'DCB';
    }
    if (response.ifsc.startsWith('HDFC')) {
      return 'HDFC';
    }
    if (response.ifsc.startsWith('SBIN')) {
      return 'SBI';
    }
    if (response.ifsc.startsWith('ICIC')) {
      return 'ICICI';
    }
    if (response.ifsc.startsWith('KKBK')) {
      return 'Kotak';
    }
    if (response.ifsc.startsWith('UTIB')) {
      return 'Axis';
    }
    return 'Unknown';
  }

  private resolveApiFeature(
    response: OliveUpiActionWebhookPayloadType,
    urlvalue: string,
  ): { apiFeature: OliveUpiApiFeatureEnum; apiSubFeature: OliveUpiApiSubFeatureEnum } {
    const urlSegments = this.getUrlSegments(urlvalue);
    const tranType = response.tranType;
    const api = response.api?.toLowerCase();

    const isSuccessPaymentConfirmation =
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS;

    if (
      isSuccessPaymentConfirmation &&
      response.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
      !['41', '42', '43', '44', '46'].includes(response.purpose)
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.PAYMENTS };
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
      response.result === OliveUpiWebhookLogStatusEnum.FAILURE &&
      response.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
      !['41', '42', '43', '44', '46'].includes(response.purpose)
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.PAYMENTS };
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
      response.subType === OliveUpiTransactionSubTypeEnum.CREDIT &&
      !['41', '42', '43', '44', '46'].includes(response.purpose)
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.CREDIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.PAYMENTS };
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
      response.subType === OliveUpiTransactionSubTypeEnum.CREDIT &&
      response.result === OliveUpiWebhookLogStatusEnum.FAILURE
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.CREDIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.PAYMENTS };
    }

    //TODO: need to check already existing - mark as top up
    if (
      isSuccessPaymentConfirmation &&
      response.purpose === '42' &&
      response.payerInfo.vpa === response.payeeInfo.vpa &&
      response.remarks?.toLowerCase().includes('upilite')
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      isSuccessPaymentConfirmation &&
      response.purpose === '42' &&
      response.payerInfo.vpa === response.payeeInfo.vpa
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      isSuccessPaymentConfirmation &&
      response.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
      ['41', '44'].includes(response.purpose)
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      isSuccessPaymentConfirmation &&
      '43' === response.purpose &&
      response.remarks?.toLowerCase().includes('deactivate')
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      isSuccessPaymentConfirmation &&
      '46' === response.purpose &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY &&
      response.result === OliveUpiWebhookLogStatusEnum.FAILURE &&
      ['41', '42', '43', '44', '46'].includes(response.purpose)
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.DEBIT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.UPI_LITE };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.COLLECT) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS &&
      response.tranType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.COLLECT_REQUEST, apiSubFeature: OliveUpiApiSubFeatureEnum.COLLECT };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PAYMENT_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
      [OliveUpiWebhookLogStatusEnum.SUCCESS, OliveUpiWebhookLogStatusEnum.FAILURE].includes(response.result) &&
      response.tranType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
      response.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
      response.purpose === '14'
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.COLLECT_PAYMENT, apiSubFeature: OliveUpiApiSubFeatureEnum.COLLECT };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.APPROVE_MANDATE) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
      tranType === OliveUpiWebhookLogTransactionTypeEnum.CREATE &&
      response.purpose === '14'
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.MANDATE_CREATED, apiSubFeature: OliveUpiApiSubFeatureEnum.MANDATES };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.MANDATE_CONFIRMATION) &&
      api === OliveUpiWebhookLogApiTypeEnum.REQ_MANDATE_CONFIRMATION &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
      tranType === OliveUpiWebhookLogTransactionTypeEnum.CREATE &&
      response.purpose === '14'
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.MANDATE_CREATED, apiSubFeature: OliveUpiApiSubFeatureEnum.MANDATES };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.RESPONSE_MANDATE) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_MANDATE &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
      tranType === OliveUpiWebhookLogTransactionTypeEnum.CREATE &&
      response.purpose === '14'
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.MANDATE_CREATED, apiSubFeature: OliveUpiApiSubFeatureEnum.MANDATES };
    }

    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.RESPONSE_MANDATE) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_MANDATE &&
      response.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
      tranType === OliveUpiWebhookLogTransactionTypeEnum.REVOKE &&
      response.purpose === '14'
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.MANDATE_REVOKED, apiSubFeature: OliveUpiApiSubFeatureEnum.MANDATES };
    }
    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.REQ_AUTH_VAL_CUST) && response.mandateInfo?.umn) {
      return {
        apiFeature: OliveUpiApiFeatureEnum.MANDATE_PRE_DEBIT,
        apiSubFeature: OliveUpiApiSubFeatureEnum.MANDATES,
      };
    }
    if (
      this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.RESPONSE_COMPLAINT) &&
      api === OliveUpiWebhookLogApiTypeEnum.RESP_COMPLAINT &&
      response.complaintInfo?.adjCode
    ) {
      return { apiFeature: OliveUpiApiFeatureEnum.COMPLAINT_RAISED, apiSubFeature: OliveUpiApiSubFeatureEnum.DISPUTES };
    }
    return { apiFeature: OliveUpiApiFeatureEnum.DEFAULT, apiSubFeature: OliveUpiApiSubFeatureEnum.DEFAULT };
  }

  public async sendNotification(upiTransactions: UpiTransaction): Promise<void> {
    try {
      const notificationContext = this.createNotificationContext(upiTransactions);
      for (const rule of this.notificationRules) {
        if (rule.canHandle(notificationContext)) {
          const customerDevice = await CustomerDevice.findOneBy({ customerId: upiTransactions.customerId });
          if (!customerDevice?.token) {
            throw 'Device token not found';
          }
          const notificationExecutor = this.createNotificationExecutor(
            upiTransactions,
            customerDevice.token,
            customerDevice.deviceId,
          );
          await rule.execute(notificationContext, notificationExecutor);
          break;
        }
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.FIREBASE_NOTIFICATION_FAILED,
        status: 'error',
        error: {
          message: (error as Error).message,
          stack: (error as Error).stack,
        },
        payload: {
          novioId: upiTransactions?.novioId,
          transactionType: upiTransactions?.tranType,
          transactionId: upiTransactions?.transactionId,
          api: upiTransactions?.api,
          url: upiTransactions?.url,
        },
      });
    }
  }

  private getUrlSegments(url?: string | null): UrlSegmentList {
    return url?.split('/') ?? [];
  }

  private hasUrlSegment(urlSegments: UrlSegmentList, segment: string): boolean {
    return urlSegments.includes(segment);
  }

  private createNotificationContext(tx: UpiTransaction): NotificationContext {
    return {
      tx,
      api: tx.api?.toLowerCase() ?? '',
      transactionType: tx.tranType,
      urlSegments: this.getUrlSegments(tx.url),
      channelId: 'high_importance_channel',
    };
  }

  private createNotificationExecutor(tx: UpiTransaction, token: string, deviceId?: string): NotificationExecutor {
    return async ({ template, params }): Promise<void> => {
      await NotificationQueue.send({
        template,
        token,
        deviceId,
        customerId: tx.customerId,
        params,
      });
    };
  }

  public async creditNovioCoins({
    customerId,
    response,
  }: {
    customerId: number;
    response: OliveUpiActionWebhookPayloadType;
  }): Promise<boolean> {
    try {
      const code = response?.payeeInfo?.code;
      if (!code) {
        return false;
      }

      const mcc = code.substring(0, 4);
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        return false;
      }
      await CustomerService.loadCustomerDetails(customer);

      const payerAccountNumber = response?.payerInfo?.accountnumber;
      const isCardIssued = Boolean(
        customer?.customerSbmLeadDetails?.cardIssued || customer?.customerDcbLeadDetails?.cardIssued,
      );
      const isCardBindWithCoBrand = payerAccountNumber
        ? CoBrandCardsBinList.some((bin) => payerAccountNumber.startsWith(bin))
        : false;
      const cardNumber =
        customer.customerSbmSummary?.cardLastFourDigits || customer.customerDcbSummary?.cardLastFourDigits;
      const isCardMatched = this.isCardMatched(cardNumber, payerAccountNumber, isCardBindWithCoBrand, isCardIssued);

      const userType = this.resolveRewardType({
        response,
        mcc,
        isCardIssued,
        isCardBindWithCoBrand,
        isCardMatched,
      });

      if (!userType) {
        return false;
      }

      let transactionPurpose: RewardsTransactionPurposeEnum;
      let coinsLimit: number;
      if (userType === OliveUserTransactionType.P2P) {
        transactionPurpose = RewardsTransactionPurposeEnum.UPI_P2P_EARNED;
        coinsLimit = UPI_NOVIO_COIN_P2P_DAY_LIMIT;
      } else if (userType === OliveUserTransactionType.P2M) {
        transactionPurpose = RewardsTransactionPurposeEnum.UPI_P2M_EARNED;
        coinsLimit = UPI_NOVIO_COIN_P2M_DAY_LIMIT;
      } else {
        transactionPurpose = RewardsTransactionPurposeEnum.UPI_CO_BRAND_P2M_EARNED;
        coinsLimit = UPI_NOVIO_COIN_P2M_DAY_LIMIT;
      }

      const coins = this.calculateNovioCoinsForOliveUpiTransaction({ amount: Number(response.amount), userType });

      // Coin-ledger crediting has migrated to novio-reward-service.
      await RewardServiceUpiEarnForwardProducer.send({
        customerId,
        novioCoins: coins,
        transactionPurpose,
        userType,
        upiTransactionId: response.txnId,
        coinsLimit: coinsLimit,
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  public calculateNovioCoinsForOliveUpiTransaction({
    amount,
    userType,
  }: {
    amount: number;
    userType: OliveUserTransactionType;
  }): number {
    let rewardConfig: { percentage: number; limit: number };

    if (userType === OliveUserTransactionType.CO_BRAND_P2M) {
      rewardConfig = {
        percentage: CO_BRAND_P2M_NOVIO_COIN_PERCENTAGE,
        limit: UPI_NOVIO_COIN_P2M_DAY_LIMIT,
      };
    } else if (userType === OliveUserTransactionType.P2M) {
      rewardConfig = {
        percentage: P2M_NOVIO_COIN_PERCENTAGE,
        limit: UPI_NOVIO_COIN_P2M_DAY_LIMIT,
      };
    } else {
      rewardConfig = {
        percentage: P2P_NOVIO_COIN_PERCENTAGE,
        limit: UPI_NOVIO_COIN_P2P_DAY_LIMIT,
      };
    }

    const { percentage, limit } = rewardConfig;

    return Math.floor(Math.min(amount * (percentage / 100), limit));
  }

  private isCardMatched(
    cardNumber: string | null | undefined,
    payerAccountNumber: string | undefined,
    isCardBindWithCoBrand: boolean,
    isCardIssued: boolean,
  ): boolean {
    if (!isCardBindWithCoBrand || !isCardIssued || !payerAccountNumber || !cardNumber || cardNumber.length < 2) {
      return false;
    }

    return cardNumber.slice(-2) === payerAccountNumber.slice(-2);
  }

  private resolveRewardType(context: RewardTypeContext): OliveUserTransactionType | undefined {
    for (const rule of this.rewardTypeRules) {
      if (rule.canHandle(context)) {
        return rule.rewardType;
      }
    }

    return undefined;
  }
}

export default new UpiTransactionService();
