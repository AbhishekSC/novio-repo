import Event from '@ioc:Adonis/Core/Event';
import { IobQueueLogStepEnum } from 'Contracts/enums/Iob';

export type IobEventOptionsType = {
  customerId: number;
  iobCustomerDetailId: number;
  step: IobQueueLogStepEnum;
};

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'iob:customer_precheck': IobEventOptionsType & { appVersion: string };
    'iob:ntb_profile_check': IobEventOptionsType;
    'iob:process_etb_customer': IobEventOptionsType;
  }
}

Event.on('iob:customer_precheck', 'IobListener.handleCustomerPrecheck');
Event.on('iob:ntb_profile_check', 'IobListener.handleNtbProfileCheck');
Event.on('iob:process_etb_customer', 'IobListener.handleEtbCustomerProcessing');
