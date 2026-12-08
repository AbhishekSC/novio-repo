import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.get('popup', 'CreditCardController.getCardPopup').as('popup');
  Route.post('list', 'CreditCardController.getAllCreditCards').as('list-cards');
  Route.post('fetch', 'CreditCardController.fetchAllCreditCards').as('fetch-cards');
  Route.post('add', 'CreditCardController.addNewCreditCard').as('add-card');
  Route.post('update', 'CreditCardController.updateCreditCard').as('update-card');
  Route.post('remove/:id', 'CreditCardController.removeCreditCard').where('id', Utils.ROUTE_ID_REGEX).as('remove-card');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/cc/card')
  .as('customer.v1.cc.card');
