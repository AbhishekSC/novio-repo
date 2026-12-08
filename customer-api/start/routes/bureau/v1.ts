import Route from '@ioc:Adonis/Core/Route';
//Not in use, to be deleted in future
Route.group(() => {
  Route.get('report-details', 'CustomerBureauController.getBureauReport').as('bureau-report');
  Route.get('report/refresh', 'CustomerBureauController.refreshBureauReport').as('report.refresh');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/bureau')
  .as('customer.v1.bureau');
