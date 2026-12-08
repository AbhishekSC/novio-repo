import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('store-pan', 'CustomerRegistrationController.storeCustomerPan').as('store-pan');
    Route.get('mobile-mismatch', 'CustomerRegistrationController.getMismatchedMobile').as('get-mobile');
    Route.post('mobile-mismatch', 'CustomerRegistrationController.confirmMismatchedMobile').as('confirm-mobile');
    Route.get('request-otp', 'CustomerRegistrationController.customerRegistrationRequestOtp')
      .middleware('throttle:requestOtp')
      .as('request-otp');
  }).middleware(['customerRegistrationAuth']);

  Route.group(() => {
    Route.post('check-customer', 'CustomerRegistrationController.checkExistingCustomer').as('check-customer');
  });

  Route.group(() => {
    Route.post('store-name', 'CustomerRegistrationController.storeName').as('store-name');
    Route.post('store-personal-info', 'CustomerRegistrationController.storePersonalInfo').as('store-personal-info');
  }).middleware(['auth']);
})
  .middleware(['caseConverter'])
  .prefix('customer/v1/register')
  .as('customer.v1.register');
