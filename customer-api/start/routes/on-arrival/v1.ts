import Route from '@ioc:Adonis/Core/Route';

// payment/status, refund, refund/initiate retired — OnArrival calls
// novio-reward-service directly for these now (same onArrivalApiKeyAuth
// shared secret, mirrored there).
//
// payment/init retired too (found and fixed later than the others — it was
// never actually cut over despite reward-service's own version having been
// built, tested, and live for a while; both were simultaneously live,
// meaning this local implementation could silently create a BookingTransaction
// row here instead of in reward-service if OnArrival were ever pointed at
// this URL instead of reward-service's). OnArrival calls
// novio-reward-service's POST onarrival/v1/payment/init now (same JWT,
// verify-only there — see onarrival_jwt_service.ts).
Route.group(() => {
  Route.group(() => {
    Route.get('/user/profile', 'OnArrivalController.fetchProfile');
  }).middleware(['onArrivalJwtAuth']);
})
  .prefix('onarrival/v1')
  .namespace('App/Controllers/Http');

// webhooks/notifications retired — OnArrival calls novio-reward-service
// directly for these now (same onArrivalWebhookAuth shared secret, mirrored
// there as onArrivalApiKeyAuth / ON_ARRIVAL_WEBHOOK_SECRET). The booking
// orchestration these drove (handleBookingConfirmation/handleBookingCancellation)
// moved with them, closing the split-brain gap where this endpoint was still
// looking up bookings in this table after the real row moved to reward-service.

// transaction-status retired — moved to novio-reward-service's
// POST /onarrival/v1/transaction-status (same `auth` x-api-key check there).
Route.group(() => {
  Route.get('/token', 'OnArrivalController.getToken');
  Route.post('/airpay-transaction-details', 'OnArrivalController.getAirpayTransactionDetails');
  Route.get('/travel-coin-details', 'OnArrivalController.getTravelCoinDetails');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/onarrival')
  .namespace('App/Controllers/Http');
