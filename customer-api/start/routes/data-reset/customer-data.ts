import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('', 'DataResetController.resetCustomerData').as('customer');
    Route.post('enable-sbm', 'DataResetController.enableSbm').as('enable.sbm');
    Route.get('logs', 'DataResetController.resetCustomerDataLogs').as('customer.logs');
  }).prefix('customer');
})
  .prefix('data-reset/v1')
  .as('data-reset.v1')
  .middleware(['dataResetAuth', 'caseConverter']);
