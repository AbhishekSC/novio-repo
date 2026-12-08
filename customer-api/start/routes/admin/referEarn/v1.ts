import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.group(() => {
    Route.post('', 'AdminController.storeReferEarnPayoutFile').as('store.refer-earn-payout-file');
    Route.get('', 'AdminController.showReferEarnPayoutLogs').as('show.refer-earn-payout-logs');
    Route.get('documents/:referEarnRewardQueueLogId', 'AdminController.downloadReferEarnPayoutDocument').as(
      'download.refer-earn-payout',
    );
  })
    .prefix('refer-earn-payout-upload')
    .as('refer-earn-payout-upload');

  Route.get('refer-earn/list/:customerId', 'AdminRewardsController.getCustomerReferralLogs')
    .where('customerId', Utils.ROUTE_ID_REGEX)
    .as('refer-earn.list');
})
  .middleware(['caseConverter', 'adminAuth'])
  .prefix('admin/v1')
  .as('admin.v1');
