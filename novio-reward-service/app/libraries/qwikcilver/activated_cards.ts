/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { type AxiosResponse } from 'axios';
import { DateTime } from 'luxon';
import Base from '#libraries/qwikcilver/base';

export type ActivatedCardsRequestDataType = {
  orderId: string;
};

type ActivatedCardsApiRequestDataType = {
  orderId: string;
};

type ProductResponseType = Record<
  string,
  {
    sku: string;
    name: string;
    balanceEnquiryInstruction: string | null;
    specialInstruction: string;
    images: {
      thumbnail: string;
      mobile: string;
      base: string;
      small: string;
    };
    cardBehaviour: string;
  }
>;

type ActivatedCardsApiResponseType = {
  products: ProductResponseType;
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
      cardPin: string | null;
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
      sequenceNumber: string;
      cardId: 5613118;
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
  currency: {
    code: string;
    numericCode: string;
    symbol: string;
  };
  deliveryMode: string;
  egvDeliveryType: string;
  delivery: {
    summary: {
      email: {
        totalCount: number;
        delivered: number;
        failed: number;
        inProgress: number;
      };
      sms: {
        totalCount: number;
        delivered: number;
        failed: number;
        inProgress: number;
      };
      totalCardsCount: number;
    };
  };
  total_cards: number;
};

export type QwikCilverCardDetailsType = {
  sku: string;
  productName: string;
  labels: Record<string, string>;
  cardNumber: string;
  cardPin: string | null;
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
  sequenceNumber: string;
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
};

export type ActivatedCardsResponseType = {
  products: ProductResponseType;
  cards: QwikCilverCardDetailsType[];
  currency: {
    code: string;
    numericCode: string;
    symbol: string;
  };
  deliveryMode: string;
  egvDeliveryType: string;
  delivery: {
    summary: {
      email: {
        totalCount: number;
        delivered: number;
        failed: number;
        inProgress: number;
      };
      sms: {
        totalCount: number;
        delivered: number;
        failed: number;
        inProgress: number;
      };
      totalCardsCount: number;
    };
  };
  totalCards: number;
};

export default class ActivatedCards extends Base<
  ActivatedCardsRequestDataType,
  ActivatedCardsApiRequestDataType,
  ActivatedCardsApiResponseType,
  ActivatedCardsResponseType
> {
  public requestKeyMap(): Record<keyof ActivatedCardsRequestDataType, keyof ActivatedCardsApiRequestDataType> {
    return {
      orderId: 'orderId',
    };
  }

  public responseKeyMap(): Record<keyof ActivatedCardsApiResponseType, keyof ActivatedCardsResponseType> {
    return {
      products: 'products',
      cards: 'cards',
      currency: 'currency',
      deliveryMode: 'deliveryMode',
      egvDeliveryType: 'egvDeliveryType',
      delivery: 'delivery',
      total_cards: 'totalCards',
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

  public async postQuery(data: string, authToken?: string): Promise<AxiosResponse | undefined> {
    try {
      const { orderId } = JSON.parse(data);
      const url = `${this.apiEndpointUrl}/${orderId}/cards`;
      const headers: Record<string, string> = {};
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      if (this.isCreatedAtClientRequired) {
        headers['dateAtClient'] = DateTime.now().toISO() || '';
      }
      if (this.isSignatureRequired) {
        headers['signature'] = this.generateSignature('GET', url);
      }
      return await axios.get(url, { headers, timeout: 30000 });
    } catch (error: any) {
      return error.response;
    }
  }
}
