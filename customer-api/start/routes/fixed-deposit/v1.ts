import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.get('/:fixedDepositId', 'FixedDepositMasterController.getFixedDepositRedirectionLink')
    .where('fixedDepositId', Utils.ROUTE_ID_REGEX)
    .as('fixed-deposit-url')
    .middleware(['auth']);

  Route.get('home', 'FixedDepositMasterController.getFixedDepositPageDetails').as('home');
  Route.get('portfolio', 'FixedDepositMasterController.getFixedDepositPortfolioDetails').as(
    'getFixedDepositPortfolioDetails',
  );
})
  .middleware(['caseConverter'])
  .prefix('customer/v1/fixed-deposit')
  .as('customer.v1.fixed-deposit');
