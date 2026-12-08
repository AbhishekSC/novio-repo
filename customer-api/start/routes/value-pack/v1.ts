import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.post('list', 'ValuePackController.getAllValuePacks').as('list');
  Route.get('details', 'ValuePackController.getValuePackDetails').as('details');

  Route.get('faq', 'ValuePackController.getValuePackFaqs').as('faq');

  Route.post('purchase/:valuePackId', 'ValuePackController.purchaseValuePack').as('purchase');
  Route.get('transaction-status/:orderId', 'ValuePackController.getValuePackTransactionStatus').as(
    'transaction-status',
  );
  Route.get('invoice/:valuePackId', 'ValuePackController.getValuePackInvoice')
    .where('valuePackId', Utils.ALPHANUMERIC)
    .as('invoice');
  Route.get('purchased', 'ValuePackController.getPurchasedValuePacks').as('purchased-value-packs');
  Route.get('share', 'ValuePackController.ShareValuePack').as('share-value-pack');
  Route.group(() => {
    Route.get('/:offerId', 'ValuePackController.getSpecialOfferValuePacks')
      .where('offerId', Utils.ROUTE_ID_REGEX)
      .as('detail');
    Route.post('purchase/:valuePackId', 'ValuePackController.purchaseSpecialOfferValuePack').as('purchase');
  })
    .prefix('special-offers')
    .as('special-offers');

  Route.get('thriwe-status/:orderId', 'ValuePackController.getThriweStatus').as('thriwe-status');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/value-pack')
  .as('customer.v1.value-pack');
