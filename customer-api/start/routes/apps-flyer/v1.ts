import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('cc/callback', 'AppsFlyerController.storeCallback').as('cc-callback');
})
  .prefix('apps-flyer')
  .as('apps-flyer');
