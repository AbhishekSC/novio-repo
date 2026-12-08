import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.group(() => {
    Route.post('', 'AdminController.storePromotionalCoins').as('store.promotional-coin');
    Route.get('', 'AdminController.showPromotionalCoinLogs').as('show.promotional-coin-logs');
    Route.get('documents/:promotionalCoinLogId', 'AdminController.downloadPromotionalCoinDocument').as(
      'download.promotional-coin',
    );
  })
    .prefix('promotional')
    .as('promotional');

  Route.get('coins/:customerId', 'AdminRewardsController.getRewardsCoins')
    .where('customerId', Utils.ROUTE_ID_REGEX)
    .as('coins');
  Route.get('transaction-history/:customerId', 'AdminRewardsController.getRewardsTransactionHistory')
    .where('customerId', Utils.ROUTE_ID_REGEX)
    .as('transaction.history');
  Route.get('list/:customerId', 'AdminRewardsController.getRewardsList')
    .where('customerId', Utils.ROUTE_ID_REGEX)
    .as('list');
})
  .middleware(['caseConverter', 'adminAuth'])
  .prefix('admin/v1/rewards')
  .as('admin.v1.rewards');
