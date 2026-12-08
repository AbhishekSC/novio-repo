import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('vouchers/refund', 'RewardServiceVoucherRefundController.initiate').as('reward-service.voucher-refund');
  Route.post('payment/initiate', 'RewardServicePaymentInitiateController.initiate').as(
    'reward-service.payment-initiate',
  );
  Route.post('payment/refund-request', 'RewardServicePaymentRefundQueueController.send').as(
    'reward-service.payment-refund-request',
  );
  // Re-enabled for the OnArrival analytics-identity bridge (MixPanel/CleverTap
  // dispatch on reward-service).
  Route.get('customers/:id/profile', 'RewardServiceCustomerProfileController.show').as(
    'reward-service.customer-profile',
  );
  Route.get('customers/by-code/:code', 'RewardServiceCustomerByCodeController.show').as(
    'reward-service.customer-by-code',
  );
  Route.get('customers/:id/device', 'RewardServiceCustomerDeviceController.show').as('reward-service.customer-device');
  Route.get('customers/:id/code', 'RewardServiceCustomerCodeController.show').as('reward-service.customer-code');
  Route.get('customers/:id/card-tier', 'RewardServiceCardTierController.show').as('reward-service.card-tier');
  Route.get('customers/:id/card-issued-status', 'RewardServiceCardIssuedStatusController.show').as(
    'reward-service.card-issued-status',
  );
  Route.get('customers/:id/tier-upgrade-banner', 'RewardServiceTierUpgradeBannerController.show').as(
    'reward-service.tier-upgrade-banner',
  );
  Route.get('rewards-listing-banners', 'RewardServiceListingBannersController.show').as(
    'reward-service.rewards-listing-banners',
  );
  Route.get('discovery/tier-upgrade-banner', 'RewardServiceTierUpgradeBannerController.showForDiscovery').as(
    'reward-service.discovery-tier-upgrade-banner',
  );
  // Route moved locally to reward-service during migration
})
  .middleware(['rewardServiceAuth'])
  .prefix('reward-service/v1')
  .as('reward-service.v1');
