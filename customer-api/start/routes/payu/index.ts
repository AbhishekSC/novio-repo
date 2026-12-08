import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('webhook', 'PayuController.handlePayuWebhook').as('webhook');
  Route.post('callback', 'PayuController.handlePayuCallbackResponse').as('callback');
})
  .prefix('payu')
  .as('payu');

Route.group(() => {
  Route.post('generate-hash', 'PayuController.generateHash').as('generate-hash');
})
  .middleware(['auth', 'caseConverter', 'throttle:auth'])
  .prefix('customer/v1/payu')
  .as('customer.v1.payu');
