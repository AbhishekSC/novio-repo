import Route from '@ioc:Adonis/Core/Route';

// Routes with customerOrGuestAuth
Route.group(() => {
  Route.post('list', 'RewardsController.getAllRewards').as('list');
  Route.get('brand-offers', 'RewardsController.getBrandOffers').as('brand-offers');
  Route.get('wallet/details', 'CustomerWalletController.getCustomerWalletDetails').as('wallet-details');
  Route.group(() => {
    Route.get('details/:voucherId', 'VoucherMasterController.getVoucherDetails').as('details');
  })
    .prefix('voucher')
    .as('voucher');
})
  .middleware(['customerOrGuestAuth', 'caseConverter'])
  .prefix('customer/v1/reward')
  .as('customer.v1.reward');

Route.group(() => {
  Route.group(() => {
    Route.get('purchased/details/:transactionId', 'VoucherMasterController.getPurchasedVoucherDetails').as(
      'purchased.details',
    );
  })
    .prefix('voucher')
    .as('voucher');

  Route.group(() => {
    Route.get('purchased/details/:bookingTransactionId', 'BookingTransactionController.getPurchasedBookingDetails').as(
      'purchased.details',
    );
  })
    .prefix('booking')
    .as('booking');

  Route.group(() => {
    Route.get('', 'RewardsController.getPromoCoinsNotificationStatus').as('get');
    Route.post('', 'RewardsController.updatePromoCoinsNotificationStatus').as('post');
  })
    .prefix('promo-coins/notification-status')
    .as('promo-coins.notification-status');

  Route.get('transaction/history', 'RewardsController.getRewardsTransactionHistory').as('transaction-history');
  Route.post('purchase/:voucherId', 'RewardsController.purchaseRewardsVoucher').as('purchase');
  Route.get('transaction-status/:orderId', 'RewardsController.getRewardsTransactionStatus').as('transaction-status');
  Route.get('invoice/:rewardId', 'RewardsController.getRewardInvoice').as('invoice');
  Route.post('initiate-refund/:orderId', 'RewardsController.initiateRefund').as('initiate-refund');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/reward')
  .as('customer.v1.reward');
