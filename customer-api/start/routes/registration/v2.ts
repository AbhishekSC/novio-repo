import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('store-hash-mobile', 'CustomerRegistrationController.createHashAndMobileV2')
    .middleware(['throttle:storeHashMobile'])
    .as('store-hash-mobile');

  Route.group(() => {
    Route.post('verify-otp', 'CustomerRegistrationController.customerRegistrationVerifyOtpV2')
      .middleware('throttle:validateOtp')
      .as('verify-otp');
  }).middleware(['customerRegistrationAuth']);
})
  .middleware(['caseConverter'])
  .prefix('customer/v2/register')
  .as('customer.v2.register');
