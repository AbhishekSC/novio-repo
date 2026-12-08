import './auth/v1';
import './report/v1';
import './rewards/v1';
import './novioScore/v1';
import './referEarn/v1';
import './spends/v1';

import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

Route.group(() => {
  Route.group(() => {
    Route.get('find', 'AdminController.getCustomerIdByMobile').as('find');
    Route.get('onboarding-status', 'AdminController.getOnboardingStatusList').as('onboarding-status');
    Route.get('list', 'AdminController.customerList').as('list');

    Route.get('details/:id', 'AdminController.customerDetails')
      .where('id', Utils.ROUTE_ID_REGEX)
      .as('details')
      .middleware(['novioAdminCustomerMaskedResponse']);

    Route.get('unmask/details', 'AdminController.unmaskCustomerDetails').as('unmask.details');

    Route.get('application/list/:customerId', 'AdminController.customerApplications')
      .where('customerId', Utils.ROUTE_ID_REGEX)
      .as('application.list');
    Route.get('credit-card/list/:customerId', 'AdminController.customerCreditCards')
      .where('customerId', Utils.ROUTE_ID_REGEX)
      .as('credit-card.list');
    Route.get('value-pack/list/:customerId', 'AdminController.customerValuePacks')
      .where('customerId', Utils.ROUTE_ID_REGEX)
      .as('value-pack.list');
    Route.get('value-pack/details/:customerValuePackId', 'AdminController.getCustomerValuePackDetails')
      .where('valuePackId', Utils.ROUTE_ID_REGEX)
      .as('value-pack.details');
    Route.group(() => {
      Route.post('', 'AdminController.storeLenderMisBatchUpdate').as('store.batch-update');
      Route.get('', 'AdminController.showMisBatchUpdate').as('show.batch-update');
      Route.get('documents/:lenderMisBatchId', 'AdminController.showMisCsvDocument')
        .where('lenderMisBatchId', Utils.ROUTE_ID_REGEX)
        .as('show.mis-documents');
    })
      .prefix('mis')
      .as('mis');
    Route.group(() => {
      Route.get('list/:id', 'AdminController.getCustomerTimelinesAndComments')
        .where('id', Utils.ROUTE_ID_REGEX)
        .as('getCustomerTimelinesAndComments');
      Route.post('comment', 'AdminController.createComment').as('createComment');
    })
      .prefix('timeline')
      .as('timeline');

    Route.group(() => {
      Route.post('', 'AdminController.storeSbmWelcomeOffer').as('store.sbm-welcome-offer');
      Route.get('', 'AdminController.showSbmWelcomeOfferLogs').as('show.sbm-welcome-offer-logs');
      Route.get('documents/:sbmWelcomeOfferLogId', 'AdminController.downloadSbmWelcomeOfferCsvDocument').as(
        'download.sbm-welcome-offer',
      );
      Route.get('details/:customerId', 'AdminController.getCustomerWelcomeOffer').as('show.welcome-offer-details');
    }).prefix('sbm-welcome-offers');

    Route.group(() => {
      Route.post('', 'AdminController.storeSbmUserRetention').as('store.sbm-user-retention');
      Route.get('', 'AdminController.showSbmUserRetentionLogs').as('show.sbm-user-retention-logs');
      Route.get('documents/:sbmUserRetentionLogId', 'AdminController.downloadSbmUserRetentionCsvDocument').as(
        'download.sbm-user-retention',
      );
    }).prefix('sbm-user-retention');

    Route.get('spense-webhooks', 'AdminController.getSpenseWebhooks').as('spense-webhooks');

    Route.get('upi/details/:customerId', 'AdminController.getCustomerUpiDetails')
      .where('customerId', Utils.ROUTE_ID_REGEX)
      .as('upi.details');

    Route.group(() => {
      Route.get('/:customerId', 'AdminController.getCustomerDcbSummary')
        .where('customerId', Utils.ROUTE_ID_REGEX)
        .as('show.customer-dcb/summary')
        .middleware(['novioAdminCustomerMaskedResponse']);

      Route.post('timeline/:customerId', 'AdminController.getCustomerDcbSummaryTimeline')
        .where('customerId', Utils.ROUTE_ID_REGEX)
        .as('show.customer-dcb/summary-timeline');
    }).prefix('dcb/summary');

    Route.group(() => {
      Route.get('/:customerId', 'AdminController.getCustomerSbmSummary')
        .where('customerId', Utils.ROUTE_ID_REGEX)
        .as('show.customer-sbm/summary')
        .middleware(['novioAdminCustomerMaskedResponse']);
      Route.post('timeline/:customerId', 'AdminController.getCustomerSbmSummaryTimeline')
        .where('customerId', Utils.ROUTE_ID_REGEX)
        .as('show.customer-sbm/summary-timeline');
    }).prefix('sbm/summary');
  })
    .prefix('customer')
    .as('customer');

  Route.post('retain-user/:customerId', 'CreditCardUserRetentionController.retainUserByAdmin')
    .where('customerId', Utils.ROUTE_ID_REGEX)
    .as('credit-card.retain-user');

  Route.group(() => {
    Route.post('upload-file', 'AdminController.uploadFileToSftp').as('sftp-upload-file');
  }).prefix('sftp');
})
  .middleware(['caseConverter', 'adminAuth'])
  .prefix('admin/v1')
  .as('admin.v1');
