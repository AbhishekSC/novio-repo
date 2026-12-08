import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.get('', 'CreditCardApplicationController.getApplications').as('applications');
  });
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/cc/application')
  .as('customer.v1.cc.application');
