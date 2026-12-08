import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import MonitoringService from 'App/Services/MonitoringService';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { IobApiStepEnum, IobFdVariationEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { DateTime } from 'luxon';
import IobHelper from '../IobHelper';
import { IobApiStepToMonitoringCodeMap } from '../contracts/constant';
import PennyDropService, { PennyDropRequestDataType, PennyDropResponseDataType } from './PennyDrop';
import TransactionRequeryService, { TransactionRequeryResponseDataType } from './TransactionRequery';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';

const NTT_SUCCESS_CODES = ['OTS0000', 'OTS0002'];
const NTT_PENDING_CODES = ['OTS0201', 'OTS0301', 'OTS0351', 'OTS0551'];
const NTT_FAILED_CODES = [
  'OTS0001',
  'OTS0101',
  'OTS0401',
  'OTS0503',
  'OTS0504',
  'OTS0506',
  'OTS0507',
  'OTS0508',
  'OTS0509',
  'OTS0510',
  'OTS0522',
  'OTS0600',
  'OTS0951',
];

class NttService {
  public async verifyBankAccount(
    iobCustomerDetail: IobCustomerDetail,
    data: { accountHolderName: string; accountNumber: string; ifscCode: string },
  ): Promise<Partial<{ status: 'SUCCESS' | 'PENDING'; screen: CustomerScreenEnum }>> {
    const nameParts = data.accountHolderName.trim().split(/\s+/);

    const firstName = nameParts[0];
    const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

    const pennyDropRequestData: PennyDropRequestDataType = {
      payInstrument: {
        merchDetails: {
          merchTxnId: `TXN${DateTime.now().toMillis()}`,
          merchTxnDate: DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss'),
        },
        payDetails: {
          custAccNo: data.accountNumber,
          custAccIfsc: data.ifscCode,
          custEmail: iobCustomerDetail.email,
        },
        custDetails: {
          billingInfo: {
            custAddr1: iobCustomerDetail.permanentAddress?.addressLine1 ?? '',
            custAddr2: iobCustomerDetail.permanentAddress?.addressLine2 ?? '',
            custCity: iobCustomerDetail.permanentAddress?.city ?? '',
            custState: iobCustomerDetail.permanentAddress?.state ?? '',
            custZipCode: iobCustomerDetail.permanentAddress?.pincode ?? '',
          },
          custEmail: iobCustomerDetail.email,
          custFirstName: firstName,
          custLastName: lastName,
          custMobile: String(iobCustomerDetail.mobile),
        },
      },
    };

    const existingSuccessLog = await this.getExistingPennyDropSuccessLog(iobCustomerDetail, data.accountNumber);

    const requestPayInstrument = (existingSuccessLog?.request as PennyDropRequestDataType)?.payInstrument;

    const hasValidBankVerificationData = this.hasValidBankVerificationData(requestPayInstrument);

    if (existingSuccessLog && hasValidBankVerificationData) {
      const responsePayInstrument = (existingSuccessLog.response as Partial<PennyDropResponseDataType>)?.payInstrument;

      const customerDetails = requestPayInstrument.custDetails;

      const meta = Object.assign(iobCustomerDetail.meta ?? {}, {
        bankAccountNumber: requestPayInstrument.payDetails.custAccNo,
        bankIfscCode: requestPayInstrument.payDetails.custAccIfsc,
        bankAccountHolderName: [customerDetails.custFirstName, customerDetails.custLastName].filter(Boolean).join(' '),
        bankVerificationTimestamp: existingSuccessLog.createdAt,
        pennyDropAtomTxnId: responsePayInstrument?.payDetails?.atomTxnId
          ? String(responsePayInstrument.payDetails.atomTxnId)
          : null,
        pennyDropMerchantTxnDate: responsePayInstrument?.merchDetails?.merchTxnDate ?? null,
      });

      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta,
        },
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(meta),
      });

      await this.triggerBankVerificationSuccessEvent(iobCustomerDetail);

      return { status: 'SUCCESS' };
    }

    let statusCode: string | null = null;
    let atomTxnId: number | null = null;
    let merchTxnDate: string | null = null;
    let isEmptyResponse = false;
    let responseTime;
    let response;

    try {
      const pennyDropService = new PennyDropService();
      const pennyDropResponse = await pennyDropService.call(pennyDropRequestData);

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: pennyDropRequestData,
        ...pennyDropResponse,
        step: IobApiStepEnum.PENNY_DROP,
      });

      const payInstrument = pennyDropResponse?.response?.payInstrument;
      statusCode = payInstrument?.responseDetails?.statusCode ?? null;
      atomTxnId = payInstrument?.payDetails?.atomTxnId ?? null;
      merchTxnDate = payInstrument?.merchDetails?.merchTxnDate ?? null;
      isEmptyResponse = !pennyDropResponse?.response;
      responseTime = pennyDropResponse?.responseTime;

      response = pennyDropResponse?.response;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.PENNY_DROP,
        request: pennyDropRequestData,
        error,
      });
    }

    const isSuccessResponse = statusCode && NTT_SUCCESS_CODES.includes(statusCode);
    const isFailedResponse = statusCode && NTT_FAILED_CODES.includes(statusCode);
    const isPendingResponse = statusCode && NTT_PENDING_CODES.includes(statusCode);
    const isUnknownStatusCode = statusCode && !isSuccessResponse && !isPendingResponse && !isFailedResponse;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.PENNY_DROP],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const meta = Object.assign(iobCustomerDetail.meta ?? {}, {
      bankAccountNumber: data.accountNumber,
      bankIfscCode: data.ifscCode,
      bankAccountHolderName: data.accountHolderName,
      bankVerificationTimestamp: DateTime.now(),
      pennyDropAtomTxnId: atomTxnId ? String(atomTxnId) : null,
      pennyDropMerchantTxnDate: merchTxnDate,
    });

    if (isSuccessResponse) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta,
        },
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(meta),
      });

      const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.PENNY_DROP);

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'success',
        screenName: CustomerScreenEnum.IOB_BANK_ACCOUNT_BOTTOM_SHEET,
        retryCount,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
        eventData,
      });

      await this.triggerBankVerificationSuccessEvent(iobCustomerDetail);

      return { status: 'SUCCESS' };
    }

    if (isFailedResponse || isUnknownStatusCode || isEmptyResponse) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {
          meta,
        },
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_VERIFICATION_RETRY,
        },
      );
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(meta),
      });

      const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.PENNY_DROP);

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_BANK_ACCOUNT_BOTTOM_SHEET,
        failedReason: 'Bank verification failed',
        retryCount,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
        eventData,
      });

      throw new UnProcessableException('Bank account verification failed. Please check the details and try again.');
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta,
      },
      {
        status: IobStatusEnum.FD_PAYMENT,
        subStatus: IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN,
      },
    );
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(meta),
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.PENNY_DROP);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: 'pending',
      screenName: CustomerScreenEnum.IOB_BANK_ACCOUNT_BOTTOM_SHEET,
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
      eventData,
    });

    return {
      status: 'PENDING',
      screen: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
    };
  }

  public async requeryTransaction(
    iobCustomerDetail: IobCustomerDetail,
  ): Promise<Partial<{ status: 'SUCCESS' | 'PENDING' | 'FAILED'; screen: CustomerScreenEnum }>> {
    if (!iobCustomerDetail.meta?.pennyDropAtomTxnId) {
      throw new UnProcessableException('Bank verification transaction details not found.');
    }

    const requeryService = new TransactionRequeryService();

    const txnId = iobCustomerDetail.meta?.pennyDropAtomTxnId;
    const txnDate = iobCustomerDetail.meta?.pennyDropMerchantTxnDate;
    const merchTxnDate = txnDate ? DateTime.fromFormat(txnDate, 'yyyy-MM-dd HH:mm:ss').toFormat('yyyy-MM-dd') : '';

    const requestData = {
      payInstrument: {
        merchDetails: {
          merchTxnId: `TXN${DateTime.now().toMillis()}`,
          merchTxnDate,
        },
        payDetails: {
          atomTxnId: txnId ?? '',
          amount: 1,
        },
      },
    };

    let response: Partial<TransactionRequeryResponseDataType> = {};
    let responseTime;
    let statusCode: string | null = null;

    try {
      const requeryResponse = await requeryService.call(requestData);

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.TRANSACTION_REQUERY,
        request: requestData,
        ...requeryResponse,
      });

      response = requeryResponse?.response ?? {};
      statusCode = response?.payInstrument?.[0]?.responseDetails?.statusCode ?? null;
      responseTime = requeryResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.TRANSACTION_REQUERY,
        request: requestData,
        error,
      });
    }

    const isSuccessResponse = statusCode && NTT_SUCCESS_CODES.includes(statusCode);
    const isPendingResponse = statusCode && NTT_PENDING_CODES.includes(statusCode);
    const isFailedResponse = statusCode && NTT_FAILED_CODES.includes(statusCode);

    const isUnknownStatusCode = statusCode && !isSuccessResponse && !isPendingResponse && !isFailedResponse;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.TRANSACTION_REQUERY],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    if (isSuccessResponse) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {},
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED,
        },
      );

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'success',
        screenName: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
        eventData,
      });

      await this.triggerBankVerificationSuccessEvent(iobCustomerDetail);

      return { status: 'SUCCESS' };
    }

    if (isFailedResponse || isUnknownStatusCode) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {},
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_VERIFICATION_RETRY,
        },
      );

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
        eventData,
      });

      return {
        screen:
          iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
            ? CustomerScreenEnum.IOB_FD_SCREEN_V2
            : CustomerScreenEnum.IOB_FD_SCREEN,
        status: 'FAILED',
      };
    }

    if (iobCustomerDetail.subStatus !== IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {},
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN,
        },
      );
    }

    const bankVerificationTimestamp = iobCustomerDetail.meta?.bankVerificationTimestamp as unknown as string;

    if (
      bankVerificationTimestamp &&
      DateTime.fromISO(bankVerificationTimestamp).plus({ minutes: 2 }) <= DateTime.now()
    ) {
      await IobHelper.updateWithTimeline(
        iobCustomerDetail,
        {},
        {
          status: IobStatusEnum.FD_PAYMENT,
          subStatus: IobSubStatusEnum.BANK_VERIFICATION_RETRY,
        },
      );

      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
        failedReason: 'Bank verification timed out',
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_NTT_VERIFICATION_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_NTT_VERIFICATION_API,
        eventData,
      });

      return {
        screen:
          iobCustomerDetail.meta?.fdVariation === IobFdVariationEnum.VARIATION_B
            ? CustomerScreenEnum.IOB_FD_SCREEN_V2
            : CustomerScreenEnum.IOB_FD_SCREEN,
        status: 'FAILED',
      };
    }

    return {
      status: 'PENDING',
      screen: CustomerScreenEnum.IOB_BANK_VERIFICATION_PENDING_SCREEN,
    };
  }

  private async getExistingPennyDropSuccessLog(
    iobCustomerDetail: IobCustomerDetail,
    accountNumber: string,
  ): Promise<IobRequestResponseLog | null> {
    const pennyDropSuccessLog = await IobRequestResponseLog.query()
      .where({
        step: IobApiStepEnum.PENNY_DROP,
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      })
      .whereRaw(`request->'payInstrument'->'payDetails'->>'custAccNo' = ?`, [accountNumber])
      .whereRaw(
        `response->'payInstrument'->'responseDetails'->>'statusCode' IN (${NTT_SUCCESS_CODES.map(() => '?').join(
          ',',
        )})`,
        NTT_SUCCESS_CODES,
      )
      .orderBy('createdAt', 'desc')
      .first();

    if (pennyDropSuccessLog) {
      return pennyDropSuccessLog;
    }

    return this.getPendingPennyDropWithSuccessfulRequery(iobCustomerDetail, accountNumber);
  }

  private async getPendingPennyDropWithSuccessfulRequery(
    iobCustomerDetail: IobCustomerDetail,
    accountNumber: string,
  ): Promise<IobRequestResponseLog | null> {
    const pendingPennyDropLog = await IobRequestResponseLog.query()
      .where({
        step: IobApiStepEnum.PENNY_DROP,
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      })
      .whereRaw(`request->'payInstrument'->'payDetails'->>'custAccNo' = ?`, [accountNumber])
      .whereRaw(
        `response->'payInstrument'->'responseDetails'->>'statusCode' IN (${NTT_PENDING_CODES.map(() => '?').join(
          ',',
        )})`,
        NTT_PENDING_CODES,
      )
      .orderBy('createdAt', 'desc')
      .first();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const merchTxnId = (pendingPennyDropLog?.request?.payInstrument as Record<string, any>)?.merchDetails?.merchTxnId;

    if (!merchTxnId) {
      return null;
    }

    const successRequeryLog = await IobRequestResponseLog.query()
      .where({
        step: IobApiStepEnum.TRANSACTION_REQUERY,
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
      })
      .whereRaw(`request->'payInstrument'->'merchDetails'->>'merchTxnId' = ?`, [merchTxnId])
      .whereRaw(
        `response->'payInstrument'->0->'responseDetails'->>'statusCode' IN (${NTT_SUCCESS_CODES.map(() => '?').join(
          ',',
        )})`,
        NTT_SUCCESS_CODES,
      )
      .first();

    if (successRequeryLog) {
      return pendingPennyDropLog;
    }

    return null;
  }

  private hasValidBankVerificationData(payInstrument?: PennyDropRequestDataType['payInstrument']): boolean {
    return Boolean(
      payInstrument?.payDetails?.custAccNo &&
        payInstrument?.payDetails?.custAccIfsc &&
        payInstrument?.custDetails?.custFirstName &&
        payInstrument?.custDetails?.custLastName,
    );
  }

  private async triggerBankVerificationSuccessEvent(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.PENNY_DROP);

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.BANK_ACCOUNT_VERIFICATION_SUCCESS,
      mixpanelEventName: MixPanelEventsEnum.BANK_ACCOUNT_VERIFICATION_SUCCESS,
      appsFlyEventName: AppsFlyerEventEnum.APF_BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        cardName: iobCustomerDetail.cardName,
        screenName: CustomerScreenEnum.IOB_BANK_ACCOUNT_BOTTOM_SHEET,
        retryCount: retryCount,
      },
    });
  }
}

export default new NttService();
