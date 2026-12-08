import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('banner/add/callback', 'CleverTapController.addBannerCallback').as('banner-add-callback');

  Route.post('offer/complimentary/callback', 'CleverTapController.complimentaryOfferCallback').as(
    'offer-complimentary-callback',
  );
})
  .middleware(['caseConverter', 'clevertapWebhookAuth'])
  .prefix('clevertap')
  .as('clevertap');
