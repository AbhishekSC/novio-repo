import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('', 'PersonalLoanMasterController.getPersonalLoanMaster').as('pl');

  Route.group(() => {
    Route.get('lead', 'PersonalLoanLeadController.createLead').as('create-lead');
  });
})
  .middleware(['caseConverter'])
  .prefix('customer/v1/personal-loan')
  .as('customer.v1.personal-loan');
