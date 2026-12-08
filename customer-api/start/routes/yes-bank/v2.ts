import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('lead', 'YesBankController.createYesBankLeadV2').as('lead');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v2/yes-bank')
  .as('customer.v2.yes-bank');
