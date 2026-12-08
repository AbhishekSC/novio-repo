import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('details', 'CustomerScreenViewController.getSecuredCardDetailsViewByFd').as('details');
  Route.get('list', 'CreditCardController.getSecuredCardsList').as('list');
  Route.get('variation-a', 'CreditCardController.getSecuredCardsVariationA').as('list-variation-a');
  Route.post('deeplink/screen', 'CustomerScreenViewController.handleSecuredCardDeeplinkJourney').as('deeplink-screen');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/cc/secured-card')
  .as('customer.v1.cc.secured-card');
