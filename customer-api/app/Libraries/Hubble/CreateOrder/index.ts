import Base from '../Base';
import Validator from './Validator';

export type CreateOrderRequestDataType = {
  productId: string;
  referenceId: string;
  amount: number;
  denominationDetails: {
    denomination: number;
    quantity: number;
  }[];
  customerDetails?: {
    name: string;
    phoneNumber: string;
    email?: string;
  };
};

type CreateOrderApiRequestDataType = {
  productId: string;
  referenceId: string;
  amount: number;
  denominationDetails: {
    denomination: number;
    quantity: number;
  }[];
  customerDetails?: {
    name: string;
    phoneNumber: string;
    email?: string;
  };
};

export type HubbleVoucherType = {
  id: string;
  cardType: string;
  cardPin: string | null;
  cardNumber: string | null;
  validTill: string;
  amount: number;
};

type CreateOrderApiResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
};

export type CreateOrderResponseType = {
  id: string;
  referenceId: string;
  status: string;
  vouchers: HubbleVoucherType[];
  failureReason: string | null;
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
      productId: 'productId',
      referenceId: 'referenceId',
      amount: 'amount',
      denominationDetails: 'denominationDetails',
      customerDetails: 'customerDetails',
    };
  }

  public responseKeyMap(): Record<keyof CreateOrderApiResponseType, keyof CreateOrderResponseType> {
    return {
      id: 'id',
      referenceId: 'referenceId',
      status: 'status',
      vouchers: 'vouchers',
      failureReason: 'failureReason',
    };
  }

  public get serviceEndpoint(): string {
    return 'v1/partners/orders';
  }

  public get timeout(): number {
    return 60000;
  }
}
