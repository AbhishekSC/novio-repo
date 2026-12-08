import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('sbm/cc/callback', 'SpenseController.storeSbmCallback').as('sbm-cc-callback');
})
  .prefix('singular')
  .as('singular');
