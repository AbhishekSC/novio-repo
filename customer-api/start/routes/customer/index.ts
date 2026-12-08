import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('update-fcm-token', 'CustomerTokenController.updateFCMToken').as('update.fcm.token');
  Route.post('update-apps-flyer-id', 'CustomerTokenController.updateAppsFlyerId').as('update.apps.flyer.id');
  Route.post('update-deeplink-attributes', 'CustomerTokenController.updateAppsFlyerDeeplinkAttributes').as(
    'update.apps-flyer.deeplink.attributes',
  );
  Route.post('update-firebase-app-instance-id', 'CustomerTokenController.updateFirebaseAppInstanceId').as(
    'update.firebase.app.instance.id',
  );
  Route.group(() => {
    Route.post('update-deeplink-attributes', 'CustomerTokenController.updateAppsFlyerDeeplinkAttributes').as(
      'update.deeplink.attributes',
    );
  })
    .prefix('apps-flyer')
    .as('apps-flyer');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
