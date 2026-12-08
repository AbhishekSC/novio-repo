import Base from '../Base';
import Validator from './Validator';
import { QwikCilverDeliveryMode } from 'Contracts/enums/Vouchers';

export type CreateOrderRequestDataType = {
  address: {
    firstname: string;
    telephone: string;
    country: string;
    postcode: string;
    email: string;
  };
  billing: {
    firstname: string;
    telephone: string;
    country: string;
    postcode: string;
    line1: string;
    city: string;
    email: string;
    region: string;
  };
  payments: [
    {
      amount: number;
      code: string;
    },
  ];
  referenceNo: string;
  syncOnly?: boolean;
  deliveryMode?: string;
  products: [
    {
      price: number;
      qty: number;
      sku: string;
      currency: string;
    },
  ];
};

type CreateOrderApiRequestDataType = {
  address: {
    firstname: string;
    telephone: string;
    country: string;
    postcode: string;
    email: string;
  };
  billing: {
    firstname: string;
    telephone: string;
    country: string;
    postcode: string;
    line1: string;
    city: string;
    region: string;
    email: string;
  };
  payments: [
    {
      amount: number;
      code: string;
    },
  ];
  refno: string;
  syncOnly: boolean;
  deliveryMode: string;
  products: [
    {
      price: number;
      qty: number;
      sku: string;
      currency: string;
    },
  ];
};

type ProductResponseType = Record<
  string,
  {
    sku: string;
    name: string;
    balanceEnquiryInstruction: string | null;
    specialInstruction: '';
    images: {
      thumbnail: string;
      mobile: string;
      base: string;
      small: string;
    };
    cardBehaviour: string;
  }
>;

type CreateOrderApiResponseType = {
  status: string;
  orderId: string;
  refno: string;
  cancel: {
    allowed: boolean;
    allowedWithIn: number;
  };
  currency: {
    code: string;
    numericCode: string;
    symbol: string;
  };
  payments: [
    {
      code: string;
      balance: string;
    },
  ];
  cards: [
    {
      sku: string;
      productName: string;
      labels: {
        cardNumber: string;
        cardPin: string;
        activationCode: string;
        samsungWalletLabel: string;
        sequenceNumber: string;
        validity: string;
      };
      cardNumber: string;
      cardPin: string;
      activationCode: string | null;
      barcode: string | null;
      activationUrl: string | null;
      redemptionUrl: {
        label: string;
        url: string;
      };
      addToSamsungWallet: string;
      formats: [];
      amount: string;
      validity: string;
      issuanceDate: string;
      sequenceNumber: '';
      cardId: number;
      recipientDetails: {
        salutation: string | null;
        name: string;
        firstname: string;
        lastname: string;
        email: string;
        mobileNumber: string;
        status: string;
        failureReason: string;
        delivery: {
          mode: string;
          status: {
            sms: {
              status: string;
              reason: string;
            };
            email: {
              status: string;
              reason: string;
            };
          };
        };
      };
      theme: string;
    },
  ];
  products: ProductResponseType;
  additionalTxnFields: [];
};
export type CreateOrderResponseType = {
  status: string;
  orderId: string;
  referenceNo: string;
  cancel: {
    allowed: boolean;
    allowedWithIn: number;
  };
  currency: {
    code: string;
    numericCode: string;
    symbol: string;
  };
  payments: [
    {
      code: string;
      balance: string;
    },
  ];
  cards: [
    {
      sku: string;
      productName: string;
      labels: {
        cardNumber: string;
        cardPin: string;
        activationCode: string;
        samsungWalletLabel: string;
        sequenceNumber: string;
        validity: string;
      };
      cardNumber: string;
      cardPin: string;
      activationCode: string | null;
      barcode: string | null;
      activationUrl: string | null;
      redemptionUrl: {
        label: string;
        url: string;
      };
      addToSamsungWallet: string;
      formats: [];
      amount: string;
      validity: string;
      issuanceDate: string;
      sequenceNumber: '';
      cardId: number;
      recipientDetails: {
        salutation: string | null;
        name: string;
        firstname: string;
        lastname: string;
        email: string;
        mobileNumber: string;
        status: string;
        failureReason: string;
        delivery: {
          mode: string;
          status: {
            sms: {
              status: string;
              reason: string;
            };
            email: {
              status: string;
              reason: string;
            };
          };
        };
      };
      theme: string;
    },
  ];
  products: ProductResponseType;
  additionalTxnFields: [];
};

export default class CreateOrder extends Base<
  CreateOrderRequestDataType,
  CreateOrderApiRequestDataType,
  CreateOrderApiResponseType,
  CreateOrderResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CreateOrderRequestDataType, keyof CreateOrderApiRequestDataType> {
    return {
      address: 'address',
      billing: 'billing',
      payments: 'payments',
      referenceNo: 'refno',
      syncOnly: 'syncOnly',
      deliveryMode: 'deliveryMode',
      products: 'products',
    };
  }

  public responseKeyMap(): Record<keyof CreateOrderApiResponseType, keyof CreateOrderResponseType> {
    return {
      status: 'status',
      orderId: 'orderId',
      refno: 'referenceNo',
      cancel: 'cancel',
      currency: 'currency',
      payments: 'payments',
      cards: 'cards',
      products: 'products',
      additionalTxnFields: 'additionalTxnFields',
    };
  }

  public get defaultRequestData(): Partial<CreateOrderRequestDataType> {
    return {
      syncOnly: true,
      deliveryMode: QwikCilverDeliveryMode.API,
    };
  }

  public get serviceEndpoint(): string {
    return 'rest/v3/order';
  }

  public get isSignatureRequired(): boolean {
    return true;
  }

  public get isCreatedAtClientRequired(): boolean {
    return true;
  }

  public get timeout(): number {
    return 60000;
  }
}
