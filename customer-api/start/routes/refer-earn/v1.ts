import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('details', 'ReferEarnController.details').as('details');
  Route.get('history/list', 'ReferEarnController.historyList').as('history.list');
  Route.get('view', 'ReferEarnController.view').as('view');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/refer-earn')
  .as('customer.v1.refer-earn');
