import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('lenders', 'LenderController.getAllLenders').as('lenders');
    Route.post('card-variants', 'CreditCardVariantController.getAllCreditCardVariants').as('card-variants');
    Route.get('card-networks', 'CreditCardNetworkController.getAllCreditCardNetworks').as('card-networks');
  })
    .middleware(['auth'])
    .prefix('masters')
    .as('masters');
  Route.group(() => {
    Route.get('all', 'MasterDataController.getAllMasterData').as('all');
  })
    .middleware(['customerOrGuestAuth'])
    .prefix('masters')
    .as('masters');
})
  .middleware(['caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
