import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('/', 'SpenseController.spenseCustomerJourneyWebhook').as('webhook');
  })
    .prefix('callback')
    .as('callback');
})
  .prefix('sbm/cc')
  .as('sbm-cc');
