import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('issue-card/:mobile', 'DataResetController.issueSbmCard').as('store-report');
})
  .prefix('sim-binding/v1')
  .as('sim-binding.v1')
  .middleware(['dataResetAuth', 'caseConverter']);
