import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('pan-detail', 'PanDetailController.getPanDetail').as('pan-detail');
})
  .middleware(['caseConverter', 'customerRegistrationAuth', 'throttle:panCheck'])
  .prefix('common/v1')
  .as('common.v1');

Route.group(() => {
  Route.get('pincode-suggestion', 'CreditCardLeadController.getPincodeSuggestions').as('pincode-suggestion');
  Route.post('validate-pincode', 'CreditCardLeadController.validatePincode').as('pincode-validate');

  Route.group(() => {
    Route.get('', 'CustomerProfileController.getCustomerProfile').as('show-profile');
  })
    .prefix('profile')
    .as('profile');

  Route.group(() => {
    Route.post('button-click', 'CleverTapController.storeButtonClick').as('button-click');
  })
    .prefix('clevertap')
    .as('clevertap');

  Route.post('verify-pan', 'PanDetailController.verifyPan').as('verify-pan').middleware(['throttle:verifyPanCheck']);
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
