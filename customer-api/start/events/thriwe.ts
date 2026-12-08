import Event from '@ioc:Adonis/Core/Event';

export type ThriwePurchaseValuePackEventOptionsType = {
  customerValuePackId: number;
};

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'thriwe:purchase_value_pack': ThriwePurchaseValuePackEventOptionsType;
  }
}

Event.on('thriwe:purchase_value_pack', 'ThriweListener.handlePurchaseValuePack');
