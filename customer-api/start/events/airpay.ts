import Event from '@ioc:Adonis/Core/Event';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';

type AirpayTransactionCallbackEventOptions = {
  airpayCallbackResponse: Partial<AirpayTransactionCallbackApiResponseType>;
};

export type AirpayStatusEventOptionsType = {
  transactionId: number;
  status: PaymentTransactionStatusEnum;
};

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'airpay:transaction_callback': AirpayTransactionCallbackEventOptions;
  }
}

Event.on('airpay:transaction_callback', 'AirpayListener.handleAirpayCallback');
