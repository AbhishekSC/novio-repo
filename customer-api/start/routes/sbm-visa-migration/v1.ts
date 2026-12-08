import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('sbm-visa-migration', 'SbmVisaMigrationController.getMigrationToken').as('migration-token');
})
  .middleware(['customerJourneyAuth', 'caseConverter', 'throttle:auth'])
  .prefix('customer/v1')
  .as('customer.v1');
