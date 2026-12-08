import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('login', 'AdminAuthController.login').as('login');
    Route.post('request-otp', 'AdminAuthController.requestOtp').as('request-otp');
  });

  Route.group(() => {
    Route.post('logout', 'AdminAuthController.logout').as('logout');
  }).middleware(['adminAuth']);
})
  .middleware(['caseConverter', 'throttle:auth'])
  .prefix('admin/v1/auth')
  .as('admin.v1.auth');
