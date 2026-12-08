import Route from '@ioc:Adonis/Core/Route';

// callback url: https://airpay-dev-api.novio.in/airpay/callback

Route.group(() => {
  Route.group(() => {
    Route.post('callback', 'AirpayController.valuePackTransactionCallback').as('callback');
  });
})
  .prefix('airpay')
  .as('airpay');
