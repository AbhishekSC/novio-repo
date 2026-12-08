import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('lead', 'YesBankController.createYesBankLead').as('lead');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/yes-bank')
  .as('customer.v1.yes-bank');
