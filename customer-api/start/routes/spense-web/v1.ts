import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('generate-token', 'CustomerSpenseWebController.generateToken').as('generate-token');
  Route.post('dedupe', 'CustomerSpenseWebController.dedupeCheck').as('dedupe');
  Route.post('create-customer', 'CustomerSpenseWebController.createOrUpdateCustomer').as('create-customer');
  Route.post('create-lead', 'CustomerSpenseWebController.createNewSbmLead').as('create-new-lead');
  Route.post('lead-id/update', 'CustomerSpenseWebController.updateSbmCustomerLeadId').as('update-lead-id');
})
  .middleware(['caseConverter'])
  .prefix('novio-api/v1/spense/web')
  .as('novio-api.v1.spense-web');
