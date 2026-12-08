import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('logout', 'CustomerAuthController.logout').as('logout');
  }).middleware(['auth']);

  Route.group(() => {
    Route.get('check-screen', 'CustomerAuthController.getRedirectionScreen').as('splash-screen.check-screen');
  }).middleware(['customerJourneyAuth']);

  Route.group(() => {
    Route.post('get-token', 'CustomerAuthController.getToken').as('get-token');
    Route.post('login', 'CustomerAuthController.login').as('login');
    Route.post('request-otp', 'CustomerAuthController.requestOtp').as('request-otp');
    Route.post('init-journey', 'CustomerAuthController.initJourney')
      .as('init-journey')
      .middleware(['extractBearerToken', 'throttle:initJourneyByDeviceId', 'throttle:initJourneyByIp']);
  });
})
  .middleware(['caseConverter', 'throttle:auth'])
  .prefix('customer/v1/auth')
  .as('customer.v1.auth');
