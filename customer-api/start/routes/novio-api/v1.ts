import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.get('report', 'CredilioApiController.getBureauReport').as('recommendation');
  })
    .prefix('bureau')
    .as('bureau');
  Route.group(() => {
    Route.post('device', 'CredilioApiController.getMobileDetails').as('device');
  })
    .prefix('customer')
    .as('customer');

  Route.group(() => {
    Route.post('customer-value-pack', 'CredilioApiController.getCustomerValuePack').as('customer-value-pack');
  }).prefix('organization');

  Route.group(() => {
    Route.post('rbl-novio-events', 'CredilioApiController.handleRblNovioMixPanelCleverTapEvents').as(
      'rbl-novio-ct-events',
    );
  }).prefix('clevertap');

  Route.group(() => {
    Route.post('mark-card-issued', 'CredilioApiController.handleRblNovioMarkCardIssued').as('rbl-novio-card-issued');
  }).prefix('rbl-novio');

  Route.group(() => {
    Route.post('check-has-card-issued-or-post-fd-lender', 'CredilioApiController.checkHasCardIssuedOrPostFdLender').as(
      'check-has-card-issued-or-post-fd-lender',
    );
    Route.post('register-novio-event', 'CredilioApiController.handleUnregisteredCustomerCleverTapEvent').as(
      'customer-register-novio-event',
    );
    Route.post('source', 'CredilioApiController.handlerSbmCustomerLeadSource').as('source');
    Route.get('fetch/sbm/attribution-meta', 'CredilioApiController.customerLeadSbmAttributionMetaDetails').as(
      'fetch.sbm.attribution-metan',
    );
  }).prefix('customer');

  Route.group(() => {
    Route.post('store-customer', 'CredilioApiController.storeYesBankCustomerDetails').as('store-customer');
    Route.post('update-customer', 'CredilioApiController.updateYesBankCustomerDetails').as('update-customer');
    Route.post('store-rupay-arn', 'YesBankController.storeRupayArn').as('store-rupay-arn');
  }).prefix('yes-bank');

  Route.post('screen-componet', 'CustomerScreenViewController.getScreenViewComponents').as('screen-view');

  Route.group(() => {
    Route.post('update-lead-reassignment', 'CredilioApiController.updateLeadReassignment').as(
      'update-lead-reassignment',
    );
  }).prefix('lead');
})
  .prefix('novio-api/v1')
  .as('novio-api.v1');
