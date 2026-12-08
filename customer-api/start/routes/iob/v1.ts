import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('accept-tnc', 'IobCustomerController.storeTermsAndConditionsAcceptance').as('accept-tnc');
  Route.get('email', 'IobCustomerController.getEmail').as('get-email');
  Route.post('email', 'IobCustomerController.storeEmail').as('store-email');
  Route.get('pan-details', 'IobCustomerController.getPanDetails').as('get-pan-details');
  Route.post('store-pan-details', 'IobCustomerController.validateAndStorePanDetails').as('validate-pan-details');
  Route.post('request-aadhaar-otp', 'IobCustomerController.requestAadhaarOtp').as('request-aadhaar-otp');
  Route.post('verify-aadhaar-otp', 'IobCustomerController.verifyAadhaarOtp').as('verify-aadhaar-otp');
  Route.post('select-fd-amount', 'IobCustomerController.selectFdAmount').as('select-fd-amount');
  Route.post('verify-bank-account', 'IobCustomerController.verifyBankAccount').as('verify-bank-account');
  Route.post('create-razorpay-order', 'IobCustomerController.createRazorpayOrder').as('create-razorpay-order');
  Route.post('verify-payment', 'IobCustomerController.verifyPayment').as('verify-payment');
  Route.get('check-payment-status', 'IobCustomerController.checkPaymentStatus').as('check-payment-status');
  Route.get('check-bank-verification-status', 'IobCustomerController.checkBankVerificationStatus').as(
    'check-bank-verification-status',
  );

  Route.group(() => {
    Route.get('', 'IobCustomerController.getPersonalInformation').as('get');
    Route.post('', 'IobCustomerController.storePersonalInformation').as('store');
  })
    .prefix('personal-information')
    .as('personal-information');

  Route.group(() => {
    Route.get('', 'IobCustomerController.getEmploymentDetails').as('get');
    Route.post('', 'IobCustomerController.storeEmploymentDetails').as('store');
  })
    .prefix('employment-details')
    .as('employment-details');

  Route.group(() => {
    Route.get('', 'IobCustomerController.getAdditionalInformation').as('get');
    Route.post('', 'IobCustomerController.storeAdditionalInformation').as('store');
  })
    .prefix('additional-information')
    .as('additional-information');

  Route.get('religion', 'IobCustomerController.getReligion').as('get-religion');
  Route.post('select-religion', 'IobCustomerController.storeReligion').as('store-religion');
  Route.get('social-status', 'IobCustomerController.getSocialStatus').as('get-social-status');
  Route.post('select-social-status', 'IobCustomerController.storeSocialStatus').as('store-social-status');

  Route.group(() => {
    Route.get('', 'IobCustomerController.getAddressDetails').as('get');
    Route.post('', 'IobCustomerController.storeAddressDetails').as('store');
  })
    .prefix('address-details')
    .as('address-details');

  Route.post('application-details', 'IobCustomerController.applicationDetails').as('application-details');
  Route.get('customer-summary', 'IobCustomerController.getCustomerSummary').as('get-customer-summary');
  Route.post('submit-summary', 'IobCustomerController.submitSummary').as('submit-summary');

  Route.group(() => {
    Route.get('', 'IobCustomerController.getNomineeDetails').as('get');
    Route.post('', 'IobCustomerController.storeNomineeDetails').as('store');
  })
    .prefix('nominee-details')
    .as('nominee-details');

  Route.group(() => {
    Route.get('', 'IobCustomerController.getNameOnCard').as('get');
    Route.post('', 'IobCustomerController.storeNameOnCard').as('store');
  })
    .prefix('name-on-card')
    .as('name-on-card');

  Route.get('check-screen', 'IobCustomerController.checkScreen').as('check-screen');
  Route.post('initiate-vkyc', 'IobCustomerController.initiateVkyc').as('initiate-vkyc');
  Route.get('lender-master-data', 'IobCustomerController.getLenderMasterData').as('get-lender-master-data');
  Route.get('pincode-data', 'IobCustomerController.getPincodeData').as('get-pincode-data');
  Route.post('create-session', 'IobCustomerController.createSession').as('create-session');

  Route.get('fixed-deposits/master', 'IobCustomerController.getFixedDepositMaster').as('get-fixed-deposit-master');
  Route.get('check-vkyc-status', 'IobCustomerController.checkVkycStatus').as('check-vkyc-status');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/iob')
  .as('customer.v1.iob');

Route.group(() => {
  Route.post('auth', 'IobVkycWebhookController.generateToken').as('auth');
  Route.post('', 'IobVkycWebhookController.handleWebhook').as('callback').middleware(['iobVkycWebhookAuth']);
})
  .prefix('vkyc/iob/callback')
  .as('vkyc.iob.callback');

Route.group(() => {
  Route.group(() => {
    Route.post('', 'IobCustomerController.iobCustomerJourneyWebhook').as('webhook');
  })
    .prefix('callback')
    .as('callback');
})
  .middleware(['isgCardMgtAuth'])
  .prefix('isg/cc')
  .as('isg-cc');

Route.group(() => {
  Route.post('webhook/upi-intent', 'RazorpayController.upiIntentWebhook');
  Route.post('webhook/tpv-verification', 'RazorpayController.tpvVerificationWebhook');
}).prefix('iob/razorpay');
