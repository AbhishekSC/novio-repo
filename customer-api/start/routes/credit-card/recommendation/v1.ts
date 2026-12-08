import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('recommendation', 'CreditCardController.getRecommendation').as('recommendation');
  Route.get('recommendation-list', 'CreditCardController.getRecommendationList').as('recommendation-list');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/cc')
  .as('customer.v1.cc');
