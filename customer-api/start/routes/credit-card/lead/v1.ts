import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('new', 'CreditCardLeadController.newLead').as('lead.new');
  Route.get('utm/new', 'CreditCardLeadController.newUtmLead').as('lead.utm.new');
  Route.post('user/create-update', 'CredilioApiController.createOrUpdateCredilioUser').as('user.create-update');

  Route.group(() => {
    Route.post('request-otp', 'CreditCardLeadController.requestOtp').as('request-otp');
    Route.post('verify-otp', 'CreditCardLeadController.verifyOtp').as('verify-otp');
  })
    .prefix('mobile-verification')
    .as('mobile-verification');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/cc/lead')
  .as('customer.v1.cc.lead');
