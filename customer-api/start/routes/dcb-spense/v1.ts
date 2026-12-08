import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('generate-token', 'DcbSpenseController.generateToken').as('generate-token');
  Route.get('application-status', 'DcbSpenseController.getDcbApplicationStatus').as('application-status');
  Route.get('onboarding-detail', 'DcbSpenseController.spenseCustomerOnboardingDetail').as('onboarding-detail');
})
  .middleware(['caseConverter'])
  .prefix('customer/v1/dcb-spense')
  .as('customer.v1.dcb-spense');

Route.group(() => {
  Route.post('callback', 'DcbSpenseController.spenseCustomerJourneyWebhook').as('callback');
})
  .prefix('dcb-spense/cc')
  .as('dcb.spense.cc');
