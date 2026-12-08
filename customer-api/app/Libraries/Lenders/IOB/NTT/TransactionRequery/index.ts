import Env from '@ioc:Adonis/Core/Env';
import Base, { DeepPartial } from '../Base';
import EncryptionService from '../Encryption';
import Validator from './Validator';

export type TransactionRequeryRequestDataType = {
  payInstrument: {
    headDetails?: {
      api: string;
      source: string;
    };
    merchDetails?: {
      merchId?: number;
      password?: string;
      merchTxnId: string;
      merchTxnDate: string;
    };
    payDetails: {
      atomTxnId: string;
      amount: number;
      txnCurrency?: string;
      signature?: string;
    };
  };
};

type TransactionRequeryApiRequestDataType = TransactionRequeryRequestDataType;

export type TransactionRequeryResponseDataType = {
  payInstrument: Array<{
    settlementDetails: {
      reconStatus: string;
    };
    merchDetails: {
      merchId: number;
      merchTxnId: string;
      merchTxnDate: string;
    };
    payDetails: {
      atomTxnId: number;
      product: string;
      amount: number;
      surchargeAmount: number;
      totalAmount: number;
    };
    payModeSpecificData: {
      subChannel: string;
      bankDetails: {
        bankTxnId: string;
        otsBankName: string;
      };
    };
    responseDetails: {
      statusCode: string;
      message: string;
      description: string;
    };
  }>;
};

type TransactionRequeryApiResponseDataType = TransactionRequeryResponseDataType;

export default class TransactionRequeryService extends Base<
  TransactionRequeryRequestDataType,
  TransactionRequeryApiRequestDataType,
  TransactionRequeryApiResponseDataType,
  TransactionRequeryResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'payment/status';
  }

  public requestKeyMap(): Record<keyof TransactionRequeryRequestDataType, keyof TransactionRequeryApiRequestDataType> {
    return {
      payInstrument: 'payInstrument',
    };
  }

  public responseKeyMap(): Record<
    keyof TransactionRequeryApiResponseDataType,
    keyof TransactionRequeryResponseDataType
  > {
    return {
      payInstrument: 'payInstrument',
    };
  }

  private get password(): string {
    return Env.get('IOB_NTT_PASSWORD', '');
  }

  private get hashKey(): string {
    return Env.get('IOB_NTT_HASH_KEY', '');
  }

  public get defaultRequestData(): DeepPartial<TransactionRequeryRequestDataType> {
    return {
      payInstrument: {
        headDetails: {
          api: 'TXNVERIFICATION',
          source: 'OTS',
        },
        merchDetails: {
          merchId: this.merchId,
          password: this.password,
        },
        payDetails: {
          txnCurrency: 'INR',
        },
      },
    };
  }

  public processRequestBeforeQuery(data: Partial<TransactionRequeryApiRequestDataType>): Record<string, unknown> {
    const payInstrument = data.payInstrument;
    if (payInstrument) {
      const merchId = payInstrument.merchDetails?.merchId?.toString() || '';
      const password = payInstrument.merchDetails?.password || '';
      const merchTxnId = payInstrument.merchDetails?.merchTxnId || '';
      const amount = payInstrument.payDetails?.amount?.toFixed(2) || '0.00';
      const txnCurrency = payInstrument.payDetails?.txnCurrency || '';
      const api = payInstrument.headDetails?.api || '';

      // Signature sequence: [merchID + Password + merchTxnID + amount + txnCurrency + api]
      const signatureParams = [merchId, password, merchTxnId, amount, txnCurrency, api];
      const signature = EncryptionService.generateSignature(this.hashKey, signatureParams);

      if (payInstrument.payDetails) {
        payInstrument.payDetails.signature = signature;
      }
    }

    return data;
  }
}
