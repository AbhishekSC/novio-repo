import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('initiate', 'OliveUpiController.initiate').as('initiate');
  Route.post('event', 'OliveUpiController.OliveUpiEvent').as('event.logs');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/upi')
  .as('customer.v1.upi');

Route.group(() => {
  Route.post('partnerbankonboarded/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.user-onboarding');
  Route.post('/profilevpa/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.profile-vpa');
  Route.post('/paymentconfirmation/:transactionId', 'OliveUpiController.consumeWebhook').as(
    'webhook.payment-confirmation',
  );
  Route.post('/collect/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.collect');
  Route.post('/approvemandate/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.approvemandate');
  Route.post('/responsemandate/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.responsemandate');
  Route.post('/responsecomplaint/:transactionId', 'OliveUpiController.consumeWebhook').as('webhook.responsecomplaint');
  Route.post('/mandateconfirmation/:transactionId', 'OliveUpiController.consumeWebhook').as(
    'webhook.mandateconfirmation',
  );
  Route.post('/reqauthvalcust/:transactionId', 'OliveUpiController.consumeWebhook').as(
    'webhook.preDebitMandateReminder',
  );
})
  .prefix('notification')
  .as('olive-upi/notification')
  .middleware(['oliveUpiWebhookAuth']);
