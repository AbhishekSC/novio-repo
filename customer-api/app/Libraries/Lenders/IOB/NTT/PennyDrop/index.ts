import Env from '@ioc:Adonis/Core/Env';
import Base, { DeepPartial } from '../Base';
import EncryptionService from '../Encryption';
import Validator from './Validator';

export type PennyDropRequestDataType = {
  payInstrument: {
    headDetails?: {
      version: string;
      payMode: string;
      channel: string;
      api: string;
      platform: string;
      stage: number;
    };
    merchDetails?: {
      merchId?: number;
      password?: string;
      merchTxnId: string;
      mccCode?: number;
      merchType?: string;
      merchTxnDate: string;
    };
    payDetails: {
      prodDetails?: Array<{
        prodName: string;
        prodAmount: number;
      }>;
      amount?: number;
      surchargeAmount?: number;
      totalAmount?: number;
      custAccNo: string;
      custAccIfsc: string;
      custEmail: string;
      clientCode?: string;
      txnCurrency?: string;
      remarks?: string;
      signature?: string;
    };
    payModeSpecificData?: {
      subChannel: string[];
    };
    custDetails: {
      custFirstName: string;
      custLastName: string;
      custEmail: string;
      custMobile: string;
      billingInfo: {
        custAddr1: string;
        custAddr2: string;
        custCity: string;
        custState: string;
        custCountry?: string;
        custZipCode: string;
      };
    };
  };
};

type PennyDropApiRequestDataType = PennyDropRequestDataType;

export type PennyDropResponseDataType = {
  payInstrument: {
    merchDetails: {
      merchId: number | null;
      userId: string | null;
      merchTxnId: string;
      mccCode: number;
      merchTxnDate: string;
    };
    payDetails: {
      atomTxnId: number;
      prodDetails: Array<{
        prodName: string;
        prodAmount: string;
      }>;
      amount: string;
      surchargeAmount: string;
      totalAmount: string;
      custAccNo: string;
      custAccIfsc: string;
      clientCode: string;
      txnCurrency: string;
      remarks: string;
      signature?: string;
      txnInitDate: string;
      txnCompleteDate: string;
    };
    payModeSpecificData: {
      subChannel: string[];
      bankDetails: {
        otsBankId: string | null;
        bankTxnId: string;
        authId: string;
        otsBankName: string;
        cardType: string | null;
        cardMaskNumber: string | null;
        qrString: string | null;
      };
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    extras: any;
    custDetails: {
      custFirstName: string;
      custLastName: string | null;
      custEmail: string | null;
      custMobile: string | null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      billingInfo: any;
    };
    responseDetails: {
      statusCode: string;
      message: string;
      description: string;
    };
  };
};

type PennyDropApiResponseDataType = PennyDropResponseDataType;

export default class PennyDropService extends Base<
  PennyDropRequestDataType,
  PennyDropApiRequestDataType,
  PennyDropApiResponseDataType,
  PennyDropResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'payment/txn';
  }

  public requestKeyMap(): Record<keyof PennyDropRequestDataType, keyof PennyDropApiRequestDataType> {
    return {
      payInstrument: 'payInstrument',
    };
  }

  public responseKeyMap(): Record<keyof PennyDropApiResponseDataType, keyof PennyDropResponseDataType> {
    return {
      payInstrument: 'payInstrument',
    };
  }

  private get password(): string {
    return Env.get('IOB_NTT_PASSWORD', '');
  }

  private get mccCode(): number {
    return Env.get('IOB_NTT_MCC_CODE');
  }

  private get hashKey(): string {
    return Env.get('IOB_NTT_HASH_KEY', '');
  }

  public get defaultRequestData(): DeepPartial<PennyDropRequestDataType> {
    return {
      payInstrument: {
        headDetails: {
          version: 'OTSv1.1',
          payMode: 'SL',
          channel: 'ECOMM',
          api: 'SALE',
          platform: 'WEB',
          stage: 1,
        },
        merchDetails: {
          merchId: this.merchId,
          password: this.password,
          mccCode: this.mccCode,
          merchType: 'R',
        },
        payDetails: {
          prodDetails: [{ prodName: 'BANK', prodAmount: 1.0 }],
          amount: 1.0,
          surchargeAmount: 0.0,
          totalAmount: 1.0,
          txnCurrency: 'INR',
          clientCode: 'CREDILIO',
          remarks: 'penny drop',
        },
        payModeSpecificData: {
          subChannel: ['PD'],
        },
        custDetails: {
          billingInfo: {
            custCountry: 'IN',
          },
        },
      },
    };
  }

  public processRequestBeforeQuery(data: Partial<PennyDropApiRequestDataType>): Record<string, unknown> {
    const payInstrument = data.payInstrument;
    if (payInstrument) {
      const merchId = payInstrument.merchDetails?.merchId?.toString() || '';
      const password = payInstrument.merchDetails?.password || '';
      const merchTxnId = payInstrument.merchDetails?.merchTxnId || '';
      const payMode = payInstrument.headDetails?.payMode || '';
      const totalAmount = payInstrument.payDetails?.totalAmount?.toFixed(2) || '0.00';
      const currency = payInstrument.payDetails?.txnCurrency || '';
      const stage = payInstrument.headDetails?.stage?.toString() || '';
      const signatureParams = [merchId, password, merchTxnId, payMode, totalAmount, currency, stage];

      const signature = EncryptionService.generateSignature(this.hashKey, signatureParams);

      if (payInstrument.payDetails) {
        payInstrument.payDetails.signature = signature;
      }
    }

    return data;
  }
}
