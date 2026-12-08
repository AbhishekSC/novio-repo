import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('master/all', 'SbmHeadlessController.getDataByScreen').as('master.all');
  Route.post('master/all', 'SbmHeadlessController.updateDataByScreen').as('master.all.update');
  Route.post('validate-pincode', 'SbmHeadlessController.validatePincode').as('validate-pincode');
  Route.get('consents-and-offers', 'SbmHeadlessController.getConsentsAndOffers').as('consents-and-offers');
  Route.post('event', 'SbmHeadlessController.trackEvent').as('track-event');
  Route.post('generate-token', 'SbmHeadlessController.generateToken').as('generate.token');
  Route.get('default-fd-amount', 'SbmHeadlessController.getDefaultFdAmount').as('default-fd-amount');
})
  .prefix('customer/v1/sbm')
  .as('customer.v1.sbm')
  .middleware(['auth', 'caseConverter']);
