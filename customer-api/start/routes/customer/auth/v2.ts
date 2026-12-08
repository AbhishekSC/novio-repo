import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.get('check-screen', 'CustomerAuthController.getRedirectionScreenV2').as('splash-screen.check-screen');
  }).middleware(['customerJourneyAuth']);
})
  .middleware(['caseConverter', 'throttle:auth'])
  .prefix('customer/v2/auth')
  .as('customer.v2.auth');
