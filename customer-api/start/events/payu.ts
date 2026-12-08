import Event from '@ioc:Adonis/Core/Event';

type PayuTransactionCallbackEventOptions = {
  payuCallbackResponse: Record<string, unknown>;
};
declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'payu:transaction_callback': PayuTransactionCallbackEventOptions;
  }
}

Event.on('payu:transaction_callback', 'PayuListener.handlePayUCallback');
