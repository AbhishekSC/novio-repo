import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('splash-screen', 'CustomerSplashScreenController.getSplashScreen')
    .as('splash-screen')
    .middleware('throttle:splashScreen');
  Route.post('app-version', 'AppVersionController.checkUpdate')
    .as('public.app-version')
    .middleware('throttle:appVersion');
})
  .middleware('caseConverter')
  .prefix('public/v1')
  .as('public.v1');
