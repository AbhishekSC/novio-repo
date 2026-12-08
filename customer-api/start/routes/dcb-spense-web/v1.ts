import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('create-lead', 'DcbSpenseWebController.createCustomerCheckDcbEligibilityAndCreateDcbLead').as(
    'create-customer.check-eligibility..create-lead',
  );
  Route.post('check-email', 'DcbSpenseWebController.checkEmail').as('check-email');
  Route.post('generate-token', 'DcbSpenseWebController.generateToken').as('generate-token');
  Route.post('lead-id/update', 'DcbSpenseWebController.updateDcbCustomerLeadId').as('update-lead-id');
})
  .middleware(['caseConverter'])
  .prefix('novio-api/v1/dcb-spense/web')
  .as('novio-api.v1.dcb-spense-web');
