import {
  UpiUrlTypeEnum,
  UpiWebhookLogStatusEnum,
  UpiTransactionSubTypeEnum,
  UpiWebhookLogTransactionTypeEnum,
  UpiWebhookLogApiTypeEnum,
  UpiApiFeatureEnum,
  UpiApiSubFeatureEnum,
} from '#contracts/enums/upi';

import type { UpiActionWebhookPayloadType } from '#contracts/types/upi';

class UpiFeatureRule {
  private static readonly PAYMENT_EXCLUDED_PURPOSES = ['41', '42', '43', '44', '46'];

  private static readonly LITE_DEBIT_PURPOSES = ['41', '44'];

  private static readonly MANDATE_CREATE_TARGETS: Array<[UpiUrlTypeEnum, UpiWebhookLogApiTypeEnum]> = [
    [UpiUrlTypeEnum.APPROVE_MANDATE, UpiWebhookLogApiTypeEnum.REQ_AUTH_MANDATE],
    [UpiUrlTypeEnum.MANDATE_CONFIRMATION, UpiWebhookLogApiTypeEnum.REQ_MANDATE_CONFIRMATION],
    [UpiUrlTypeEnum.RESPONSE_MANDATE, UpiWebhookLogApiTypeEnum.RESP_MANDATE],
  ];

  public resolveApiFeature(
    response: UpiActionWebhookPayloadType,
    urlType: UpiUrlTypeEnum,
  ): { apiFeature: UpiApiFeatureEnum; apiSubFeature: UpiApiSubFeatureEnum } {
    const { tranType, purpose, subType, result, mandateInfo, complaintInfo, payerInfo, payeeInfo, remarks } = response;
    const api = response.api?.toLowerCase();

    const isPaymentConfirmation = urlType === UpiUrlTypeEnum.PAYMENT_CONFIRMATION;
    const isRespPay = api === UpiWebhookLogApiTypeEnum.RESP_PAY;
    const isReqTxnConfirmation = api === UpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION;
    const isSuccess = result === UpiWebhookLogStatusEnum.SUCCESS;
    const isFailure = result === UpiWebhookLogStatusEnum.FAILURE;
    const isDebit = subType === UpiTransactionSubTypeEnum.DEBIT;
    const isCredit = subType === UpiTransactionSubTypeEnum.CREDIT;
    const isExcludedPurpose = UpiFeatureRule.PAYMENT_EXCLUDED_PURPOSES.includes(purpose);
    const isSelfTransfer = payerInfo?.vpa === payeeInfo?.vpa;
    const remarksInclude = (kw: string): boolean => remarks?.toLowerCase().includes(kw) ?? false;
    const isSuccessPaymentConfirmation = isPaymentConfirmation && isRespPay && isSuccess;

    const rules: Array<{
      when: boolean;
      apiFeature: UpiApiFeatureEnum;
      apiSubFeature: UpiApiSubFeatureEnum;
    }> = [
      // --- Standard payments (rules 1–4 in the original, unchanged logic) ---
      {
        when: isSuccessPaymentConfirmation && isDebit && !isExcludedPurpose,
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
      },
      {
        when: isPaymentConfirmation && isRespPay && isFailure && isDebit && !isExcludedPurpose,
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
      },
      {
        when: isPaymentConfirmation && isReqTxnConfirmation && isSuccess && isCredit && !isExcludedPurpose,
        apiFeature: UpiApiFeatureEnum.CREDIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
      },
      {
        when: isPaymentConfirmation && isReqTxnConfirmation && isCredit && isFailure,
        apiFeature: UpiApiFeatureEnum.CREDIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.PAYMENTS,
      },

      // --- UPI Lite ---
      {
        when: isSuccessPaymentConfirmation && purpose === '42' && isSelfTransfer,
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
      },
      {
        when: isSuccessPaymentConfirmation && isDebit && UpiFeatureRule.LITE_DEBIT_PURPOSES.includes(purpose),
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
      },
      {
        when: isSuccessPaymentConfirmation && purpose === '43' && remarksInclude('deactivate'),
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
      },
      // Original rule 9 re-checked `result === SUCCESS`, already guaranteed by
      // isSuccessPaymentConfirmation — redundant condition dropped.
      {
        when: isSuccessPaymentConfirmation && purpose === '46',
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
      },
      {
        when: isPaymentConfirmation && isRespPay && isFailure && isExcludedPurpose,
        apiFeature: UpiApiFeatureEnum.DEBIT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.UPI_LITE,
      },

      // --- Collect ---
      {
        when:
          urlType === UpiUrlTypeEnum.COLLECT &&
          api === UpiWebhookLogApiTypeEnum.REQ_AUTH_DETAILS &&
          tranType === UpiWebhookLogTransactionTypeEnum.COLLECT,
        apiFeature: UpiApiFeatureEnum.COLLECT_REQUEST,
        apiSubFeature: UpiApiSubFeatureEnum.COLLECT,
      },
      {
        when:
          isPaymentConfirmation &&
          isReqTxnConfirmation &&
          (isSuccess || isFailure) &&
          tranType === UpiWebhookLogTransactionTypeEnum.COLLECT &&
          isDebit &&
          purpose === '14',
        apiFeature: UpiApiFeatureEnum.COLLECT_PAYMENT,
        apiSubFeature: UpiApiSubFeatureEnum.COLLECT,
      },

      // --- Mandates ---
      {
        when:
          isSuccess &&
          tranType === UpiWebhookLogTransactionTypeEnum.CREATE &&
          purpose === '14' &&
          UpiFeatureRule.MANDATE_CREATE_TARGETS.some(([u, a]) => urlType === u && api === a),
        apiFeature: UpiApiFeatureEnum.MANDATE_CREATED,
        apiSubFeature: UpiApiSubFeatureEnum.MANDATES,
      },
      {
        when:
          urlType === UpiUrlTypeEnum.RESPONSE_MANDATE &&
          api === UpiWebhookLogApiTypeEnum.RESP_MANDATE &&
          isSuccess &&
          tranType === UpiWebhookLogTransactionTypeEnum.REVOKE &&
          purpose === '14',
        apiFeature: UpiApiFeatureEnum.MANDATE_REVOKED,
        apiSubFeature: UpiApiSubFeatureEnum.MANDATES,
      },
      {
        when: urlType === UpiUrlTypeEnum.REQ_AUTH_VAL_CUST && !!mandateInfo?.umn,
        apiFeature: UpiApiFeatureEnum.MANDATE_PRE_DEBIT,
        apiSubFeature: UpiApiSubFeatureEnum.MANDATES,
      },

      // --- Complaints ---
      {
        when:
          urlType === UpiUrlTypeEnum.RESPONSE_COMPLAINT &&
          api === UpiWebhookLogApiTypeEnum.RESP_COMPLAINT &&
          !!complaintInfo?.adjCode,
        apiFeature: UpiApiFeatureEnum.COMPLAINT_RAISED,
        apiSubFeature: UpiApiSubFeatureEnum.DISPUTES,
      },
    ];

    const matched = rules.find((rule) => rule.when);
    return matched
      ? { apiFeature: matched.apiFeature, apiSubFeature: matched.apiSubFeature }
      : { apiFeature: UpiApiFeatureEnum.DEFAULT, apiSubFeature: UpiApiSubFeatureEnum.DEFAULT };
  }
}

export default new UpiFeatureRule();
