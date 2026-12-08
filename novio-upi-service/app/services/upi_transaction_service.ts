import {
  CardIssuerBinList,
  CustomerUpiAccountTypeEnum,
  UpiApiFeatureEnum,
  UpiApiSubFeatureEnum,
  UpiStatusEnum,
  UpiTransactionSubTypeEnum,
  UpiUrlTypeEnum,
  UpiWebhookLogApiTypeEnum,
  UpiWebhookLogStatusEnum,
  UpiWebhookLogTransactionTypeEnum,
} from '#contracts/enums/upi';
import UpiTransaction from '#models/upi_transaction';
import {
  type UpiActionWebhookPayloadType,
  type UpiCustomerOnboardingWebhookPayloadType,
  type UpiProfileVpaWebhookPayloadType,
  type UpiWebhookPayloadType,
} from '#types/upi';
import UpiCustomerDetail from '#models/upi_customer_detail';
import { type CountType } from '#types/core';
import { DateTime } from 'luxon';
import UpiFeatureRule from '#services/rules/upi_feature';
import CustomerUpiAccount from '#models/customer_upi_account';
import NovioUpiVpaOrStatusProducer from '#producers/novio_upi_vpa_or_status_producer';

class UpiTransactionService {
  private readonly creditAccountTypes = ['SOD', 'CREDIT'];

  public resolveVpaType(accountType: string): CustomerUpiAccountTypeEnum | null {
    const normalized = accountType?.toUpperCase().trim();
    if (!normalized) {
      return null;
    }
    if (this.creditAccountTypes.includes(normalized)) {
      return CustomerUpiAccountTypeEnum.CREDIT;
    }
    return CustomerUpiAccountTypeEnum.BANK_ACCOUNT;
  }

  public async storeUpiAccountVpa(upiTransaction: UpiTransaction): Promise<void> {
    const vpaType = this.resolveVpaType(upiTransaction.accountType);
    if (
      vpaType &&
      upiTransaction.profileVpa &&
      [UpiApiSubFeatureEnum.PARTNER_ONBOARDING, UpiApiSubFeatureEnum.VPA_PROFILE].includes(upiTransaction.apiSubFeature)
    ) {
      const isPrimary = vpaType === CustomerUpiAccountTypeEnum.BANK_ACCOUNT;
      const existingAccount = await CustomerUpiAccount.findOne({ vpa: upiTransaction.profileVpa });
      if (isPrimary) {
        await NovioUpiVpaOrStatusProducer.send({
          novioCode: upiTransaction.novioCode,
          vpa: upiTransaction.profileVpa,
        });
      }
      if (existingAccount) {
        await CustomerUpiAccount.validateUpdate(existingAccount.id, {
          vpa: upiTransaction.profileVpa,
          type: vpaType,
          accountType: upiTransaction.accountType,
          isNovioCard: upiTransaction.isNovioCardLinked,
          isPrimary: existingAccount.isPrimary || isPrimary,
        });
        return;
      }
      await CustomerUpiAccount.validateCreate({
        novioCode: upiTransaction.novioCode,
        vpa: upiTransaction.profileVpa,
        accountType: upiTransaction.accountType,
        isNovioCard: upiTransaction.isNovioCardLinked,
        type: vpaType,
        isPrimary,
      });
    }
  }

  public async updateCustomerUpiStatus(novioCode: string, upiStatus: UpiStatusEnum): Promise<void> {
    const customerDetails = await UpiCustomerDetail.findOne({ novioCode });
    if (!customerDetails) {
      return;
    }
    if ([UpiStatusEnum.ACTIVATED].includes(customerDetails.upiStatus)) {
      return;
    }
    await NovioUpiVpaOrStatusProducer.send({
      novioCode,
      upiStatus,
    });
    await UpiCustomerDetail.validateUpdate(customerDetails.id, {
      upiStatus: upiStatus,
    });
  }

  public async storeFromWebhookLog({
    upiWebhookLogId,
    transactionId,
    response,
    urlType,
    novioCode,
  }: {
    upiWebhookLogId: string;
    response: UpiWebhookPayloadType;
    urlType: UpiUrlTypeEnum;
    transactionId: string;
    novioCode: string;
  }): Promise<UpiTransaction> {
    const upiTransaction = await UpiTransaction.findOne({ upiWebhookLogId });
    if (upiTransaction) {
      return upiTransaction;
    }
    if (urlType === UpiUrlTypeEnum.PARTNER_BANK_ONBOARDED) {
      await this.updateCustomerUpiStatus(novioCode, UpiStatusEnum.REGISTERED);
      return this.storeOnboardingTransaction(
        upiWebhookLogId,
        transactionId,
        response as UpiCustomerOnboardingWebhookPayloadType,
        urlType,
        novioCode,
      );
    }
    if (urlType === UpiUrlTypeEnum.PROFILE_VPA) {
      await this.updateCustomerUpiStatus(novioCode, UpiStatusEnum.REGISTERED);
      return this.storeProfileVpaTransaction(
        upiWebhookLogId,
        transactionId,
        response as UpiProfileVpaWebhookPayloadType,
        urlType,
        novioCode,
      );
    }
    await this.updateCustomerUpiStatus(novioCode, UpiStatusEnum.ACTIVATED);
    return this.storeActionTransaction(
      upiWebhookLogId,
      transactionId,
      response as UpiActionWebhookPayloadType,
      urlType,
      novioCode,
    );
  }

  public async getCoBrandCard(novioCode: string, accountNumber?: string, accountType?: string): Promise<string | null> {
    if (accountType?.toLowerCase() !== 'credit') {
      return null;
    }
    if (!accountNumber) {
      return null;
    }
    const customerDetails = await UpiCustomerDetail.findOne({ novioCode });
    if (!customerDetails?.cardSummary) {
      return null;
    }
    const { sbmCardNumber, dcbCardNumber } = customerDetails.cardSummary;
    if (!sbmCardNumber && !dcbCardNumber) {
      return null;
    }
    if (
      sbmCardNumber &&
      CardIssuerBinList.SBM.some((bin) => accountNumber?.startsWith(bin)) &&
      accountNumber.endsWith(sbmCardNumber?.slice(-2))
    ) {
      return 'SBM';
    }
    if (
      dcbCardNumber &&
      CardIssuerBinList.DCB.some((bin) => accountNumber?.startsWith(bin)) &&
      accountNumber.endsWith(dcbCardNumber?.slice(-2))
    ) {
      return 'DCB';
    }
    return null;
  }

  private async isFirstAccountLinked(
    novioCode: string,
    response: UpiCustomerOnboardingWebhookPayloadType,
  ): Promise<boolean> {
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('novioCode'), novioCode)
      .andWhere(UpiTransaction.columnName('apiSubFeature'), UpiApiSubFeatureEnum.PARTNER_ONBOARDING)
      .andWhere(UpiTransaction.columnName('timestamp'), '<', response.timeStamp)
      .count('* as count')
      .pojo<CountType>();

    return count === 0;
  }

  private getPayerInfo(response: UpiActionWebhookPayloadType): Record<string, unknown> {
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

  private getPayeeInfo(response: UpiActionWebhookPayloadType): Record<string, unknown> {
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

  private getMandateInfo(response: UpiActionWebhookPayloadType): Record<string, unknown> {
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

  private getComplaintInfo(response: UpiActionWebhookPayloadType): Record<string, unknown> {
    return {
      adjCode: response.complaintInfo?.adjCode,
      adjFlag: response.complaintInfo?.adjFlag,
      adjRemarks: response.complaintInfo?.adjRemarks,
      complaintResolved: response.complaintInfo?.complaintResolved,
    };
  }

  private async getIsFirstUpiPaymentTransaction(
    novioCode: string,
    response: UpiActionWebhookPayloadType,
  ): Promise<boolean> {
    const api = response?.api?.toLowerCase() as UpiWebhookLogApiTypeEnum;
    if (response.subType !== UpiTransactionSubTypeEnum.DEBIT || api !== UpiWebhookLogApiTypeEnum.RESP_PAY) {
      return false;
    }
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('novioCode'), novioCode)
      .where(UpiTransaction.columnName('subType'), UpiTransactionSubTypeEnum.DEBIT)
      .where(UpiTransaction.columnName('result'), UpiWebhookLogStatusEnum.SUCCESS)
      .where(UpiTransaction.columnName('api'), UpiWebhookLogApiTypeEnum.RESP_PAY)
      .pojo<CountType>()
      .count('* as count');

    return count === 0;
  }

  private async getIsFirstNovioCreditTransaction(
    novioCode: string,
    response: UpiActionWebhookPayloadType,
  ): Promise<boolean> {
    const novioCardTxn = await this.getCoBrandCard(
      novioCode,
      response?.payerInfo?.accountnumber,
      response?.payerInfo?.accounttype,
    );

    const isNovioCardTxn = novioCardTxn !== null;
    const api = response?.api?.toLowerCase() as UpiWebhookLogApiTypeEnum;
    if (!isNovioCardTxn || api !== UpiWebhookLogApiTypeEnum.RESP_PAY) {
      return false;
    }
    const [{ count }] = await UpiTransaction.query()
      .where(UpiTransaction.columnName('novioCode'), novioCode)
      .where(UpiTransaction.columnName('subType'), UpiTransactionSubTypeEnum.CREDIT)
      .where(UpiTransaction.columnName('result'), UpiWebhookLogStatusEnum.SUCCESS)
      .where(UpiTransaction.columnName('api'), UpiWebhookLogApiTypeEnum.RESP_PAY)
      .pojo<CountType>()
      .count('* as count');

    return count === 0;
  }

  private async storeOnboardingTransaction(
    upiWebhookLogId: string,
    transactionId: string,
    response: UpiCustomerOnboardingWebhookPayloadType,
    urlType: string,
    novioCode: string,
  ): Promise<UpiTransaction> {
    const [coBrandCard, isFirstAccountLinked] = await Promise.all([
      this.getCoBrandCard(novioCode, response.accountnumber, response.acType),
      this.isFirstAccountLinked(novioCode, response),
    ]);

    const parsedTimestamp = response?.timeStamp ? DateTime.fromJSDate(new Date(response.timeStamp)) : DateTime.now();
    const timestamp = parsedTimestamp?.isValid ? parsedTimestamp : DateTime.now();

    return UpiTransaction.validateCreate({
      upiWebhookLogId: upiWebhookLogId,
      urlType,
      apiFeature: UpiApiFeatureEnum.ACCOUNT_LINKED,
      apiSubFeature: UpiApiSubFeatureEnum.PARTNER_ONBOARDING,
      novioCode: novioCode,
      transactionId: transactionId,
      accountType: response.acType,
      profileVpa: response.vpa,
      bankPartner: this.getPartnerBank(response),
      isNovioCardLinked: coBrandCard !== null,
      novioCardIssuer: coBrandCard,
      isFirstAccountLinked: isFirstAccountLinked,
      name: response.name,
      mobile: response.mobilenumber,
      accountNumber: response.accountnumber,
      accountLinkType: this.getAccountLinkingStatus(response.acType),
      bankIfsc: response.ifsc,
      bankName: response.bankname,
      timestamp: timestamp.toFormat('yyyy-MM-dd HH:mm:ss'),
    });
  }

  private async storeProfileVpaTransaction(
    upiWebhookLogId: string,
    transactionId: string,
    response: UpiProfileVpaWebhookPayloadType,
    urlType: string,
    novioCode: string,
  ): Promise<UpiTransaction> {
    const cardIssuer = await this.getCoBrandCard(novioCode, response.accountNumber, response.actype);
    return UpiTransaction.validateCreate({
      novioCode: novioCode,
      upiWebhookLogId: upiWebhookLogId,
      urlType: urlType,
      apiFeature: UpiApiFeatureEnum.VPA_UPDATED,
      apiSubFeature: UpiApiSubFeatureEnum.VPA_PROFILE,
      transactionId: transactionId,
      profileVpa: response.profileVpa,
      vpaHandle: response.vpa,
      bankPartner: this.getPartnerBank(response),
      accountLinkType: this.getAccountLinkingStatus(response.actype),
      isNovioCardLinked: cardIssuer !== null,
      novioCardIssuer: cardIssuer,
      name: response.name,
      mobile: response.mobileNumber,
      accountNumber: response.accountNumber,
      bankIfsc: response.ifsc,
      accountType: response.actype,
    });
  }

  private async storeActionTransaction(
    upiWebhookLogId: string,
    transactionId: string,
    response: UpiActionWebhookPayloadType,
    urlType: UpiUrlTypeEnum,
    novioCode: string,
  ): Promise<UpiTransaction> {
    const { apiFeature, apiSubFeature } = UpiFeatureRule.resolveApiFeature(response, urlType);
    const novioTrnx = await this.getCoBrandCard(
      novioCode,
      response?.payerInfo?.accountnumber,
      response?.payerInfo?.accounttype,
    );
    const dataPayload = {
      ...this.getPayerInfo(response),
      ...this.getPayeeInfo(response),
      ...this.getMandateInfo(response),
      ...this.getComplaintInfo(response),
    };

    const parsedTimestamp = response.timeStamp ? DateTime.fromJSDate(new Date(response.timeStamp)) : DateTime.now();

    return UpiTransaction.validateCreate({
      novioCode: novioCode,
      upiWebhookLogId: upiWebhookLogId,
      urlType: urlType,
      transactionId: transactionId,
      apiFeature: apiFeature,
      apiSubFeature: apiSubFeature,
      txnId: response.txnId,
      rrn: response.rrn,
      timestamp: parsedTimestamp.toFormat('yyyy-MM-dd HH:mm:ss'),
      refUrl: response.refUrl,
      novioCardIssuer: novioTrnx,
      api: response.api,
      prodType: response.prodType,
      amount: response.amount,
      result: response.result,
      remarks: response.remarks,
      errorMessage: response.result === UpiWebhookLogStatusEnum.FAILURE ? response.msg : '',
      errorCode: response.result === UpiWebhookLogStatusEnum.FAILURE ? response.code : '',
      orderId: response.orderId,
      subType: response.subType,
      tranType: response.tranType,
      purposeCode: response.purpose,
      initmode: response.initmode,
      expiryTime: response.expiryTime,

      code: response.code,
      ...dataPayload,
      txnDirection: response.subType === UpiTransactionSubTypeEnum.DEBIT ? 'OUTWARD' : 'INWARD',
      paymentType: response?.payeeInfo?.code === '0000' ? 'P2P' : 'P2M',

      isUpiLitePayment: '44' === response.purpose,
      liteSubType: this.getLiteSubType(response),
      isNovioCardTxn: novioTrnx !== null,
      mandateStage: this.getMandateStage(urlType, response),

      isFirstUpiPayment: await this.getIsFirstUpiPaymentTransaction(novioCode, response),
      isFirstNovioCreditTransaction: await this.getIsFirstNovioCreditTransaction(novioCode, response),
      collectStatus: this.getCollectStatus(urlType, response),
    });
  }

  private getCollectStatus(url: string, response: UpiActionWebhookPayloadType): string {
    const api = response?.api?.toLowerCase() as UpiWebhookLogApiTypeEnum;
    switch (true) {
      case url === UpiUrlTypeEnum.COLLECT && api === UpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS:
        return 'RECEIVED';
      case url === UpiUrlTypeEnum.PAYMENT_CONFIRMATION &&
        api === UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        response.subType === UpiTransactionSubTypeEnum.DEBIT &&
        response.result === UpiWebhookLogStatusEnum.SUCCESS:
        return 'APPROVED';
      case url === UpiUrlTypeEnum.PAYMENT_CONFIRMATION &&
        api === UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION &&
        response.result === UpiWebhookLogStatusEnum.FAILURE:
        return 'REJECTED';
      case url === UpiUrlTypeEnum.PAYMENT_CONFIRMATION &&
        response.expiryTime &&
        DateTime.fromJSDate(new Date(response.expiryTime)).isValid &&
        DateTime.fromJSDate(new Date(response.expiryTime)).diffNow().as('seconds') < 0:
        return 'EXPIRED';
      default:
        return 'UNKNOWN';
    }
  }

  private getMandateStage(urlType: string, response: UpiActionWebhookPayloadType): string {
    if (urlType === UpiUrlTypeEnum.APPROVE_MANDATE) {
      return 'Step 1: PIN Auth';
    }
    if (urlType === UpiUrlTypeEnum.MANDATE_CONFIRMATION) {
      return 'Step 2: NPCI Confirmed';
    }
    if (urlType === UpiUrlTypeEnum.RESPONSE_MANDATE && response.tranType === UpiWebhookLogTransactionTypeEnum.CREATE) {
      return 'Step 3: Bank Active';
    }
    if (urlType === UpiUrlTypeEnum.RESPONSE_MANDATE && response.tranType === UpiWebhookLogTransactionTypeEnum.REVOKE) {
      return 'Revoked';
    }
    if (urlType === UpiUrlTypeEnum.REQ_AUTH_VAL_CUST) {
      return 'Pre-Debit Notification';
    }
    return 'Unknown';
  }

  private getAccountLinkingStatus(actype: string): string {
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

  private getLiteSubType(response: UpiActionWebhookPayloadType): string {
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

  private getPartnerBank(response: UpiCustomerOnboardingWebhookPayloadType | UpiProfileVpaWebhookPayloadType): string {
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
}

export default new UpiTransactionService();
