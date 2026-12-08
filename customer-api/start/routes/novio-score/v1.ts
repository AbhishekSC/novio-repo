import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('get-screen', 'NovioScoreController.getScreen').as('get-screen');

  Route.get('plans', 'NovioScoreController.getPlans').as('plans');
  Route.group(() => {
    Route.post('purchase', 'NovioScoreController.purchasePlan').as('purchase-plan');
  }).prefix('plan');
  Route.get('transaction-status/:orderId', 'NovioScoreController.getTransactionStatus').as('transaction-status');
  Route.get('details', 'NovioScoreController.getNovioScoreDetails').as('details');
  Route.get('ntc-details', 'NovioScoreController.getNovioScoreNtcDetails').as('ntc-details');
  Route.get('driver-details/:creditScoreDriver', 'NovioScoreController.getNovioScoreDriverDetails').as(
    'driver-details',
  );
  Route.get('transaction-history', 'NovioScoreController.getNovioScoreTransactionHistory').as('transaction-history');
  Route.post('generate-video', 'NovioScoreController.generateVideo').as('generate-video');
  Route.get('get-status', 'NovioScoreController.getVideoStatus').as('get-video-status');
  Route.get('video-list', 'NovioScoreController.getVideoList').as('video-list');
  Route.post('generate-pdf-report', 'NovioScoreController.generatePdfReport').as('pdf-report');
  Route.get('get-pdf-status', 'NovioScoreController.getPdfStatus').as('get-pdf-status');
  Route.get('invoice/:customerNovioScorePlanId', 'NovioScoreController.getPlanInvoice').as('invoice');
  Route.post('store-personal-info', 'NovioScoreController.storePersonalInfo').as('store-personal-info');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/novio-score')
  .as('customer.v1.novio-score');

Route.group(() => {
  Route.get('get-screen', 'NovioScoreController.getScreen').as('get-screen');

  Route.get('plans', 'NovioScoreController.getPlans').as('plans');
  Route.group(() => {
    Route.post('purchase', 'NovioScoreController.purchasePlan').as('purchase-plan');
  }).prefix('plan');
  Route.get('transaction-status/:orderId', 'NovioScoreController.getTransactionStatus').as('transaction-status');
  Route.get('details', 'NovioScoreController.getNovioScoreDetails').as('details');
  Route.get('ntc-details', 'NovioScoreController.getNovioScoreNtcDetails').as('ntc-details');
  Route.get('driver-details/:creditScoreDriver', 'NovioScoreController.getNovioScoreDriverDetails').as(
    'driver-details',
  );
  Route.get('transaction-history', 'NovioScoreController.getNovioScoreTransactionHistory').as('transaction-history');
  Route.post('generate-video', 'NovioScoreController.generateVideo').as('generate-video');
  Route.get('get-status', 'NovioScoreController.getVideoStatus').as('get-video-status');
  Route.get('video-list', 'NovioScoreController.getVideoList').as('video-list');
  Route.post('generate-pdf-report', 'NovioScoreController.generatePdfReport').as('pdf-report');
  Route.get('get-pdf-status', 'NovioScoreController.getPdfStatus').as('get-pdf-status');
  Route.get('invoice/:customerNovioScorePlanId', 'NovioScoreController.getPlanInvoice').as('invoice');
  Route.post('store-personal-info', 'NovioScoreController.storePersonalInfo').as('store-personal-info');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/credit-score')
  .as('customer.v1.credit-score');
