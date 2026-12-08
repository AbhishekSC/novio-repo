import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('generate-token', 'SpenseController.generateToken').as('generate.token');
  Route.get('application-status', 'SpenseController.getSbmApplicationStatus').as('application.status');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/spense')
  .as('customer.v1.spense');
