import Route from '@ioc:Adonis/Core/Route';

// Reverse-direction, same trust boundary as reward-service/v1 (same shared
// secret, same rewardServiceAuth middleware) — but named payment-api, not
// reward-service, since the data itself is Payment-domain, not
// reward-service-domain. See PaymentServiceTransactionsController for why.
Route.group(() => {
  Route.get('transactions', 'PaymentServiceTransactionsController.index').as('payment-service.transactions');
  Route.get('transactions/recent', 'PaymentServiceTransactionsController.recent').as('payment-service.transactions-recent');
})
  .middleware(['rewardServiceAuth'])
  .prefix('payment-api/v1')
  .as('payment-service.v1');
