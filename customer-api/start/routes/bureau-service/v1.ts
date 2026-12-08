import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('update', 'BureauController.handleBureauReportFromCallback').as('store-update-bureau-report');
})
  .middleware(['bureauServiceAuth'])
  .prefix('bureau/v1')
  .as('bureau.v1');
