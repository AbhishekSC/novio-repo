import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('credentials', 'SdkConfigController.getAppCredentials').as('credentials');
})
  .prefix('sdk/v1')
  .as('sdk/v1');
