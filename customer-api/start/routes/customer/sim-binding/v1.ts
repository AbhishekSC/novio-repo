import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('initiate', 'CustomerSimBindingController.initiate').as('initiate');
  Route.post('bind', 'CustomerSimBindingController.bind').as('generate');
  Route.get('status', 'CustomerSimBindingController.status').as('check');
  Route.get('validate', 'CustomerSimBindingController.validate').as('validate');

  Route.group(() => {
    Route.get('setup', 'CustomerSimBindingController.setupMpin').as('setup');
    Route.post('validate', 'CustomerSimBindingController.validateMpin').as('validate');
    Route.get('register-biometric', 'CustomerSimBindingController.registerBiometric').as('register.biometric');
    Route.get('get-name', 'CustomerSimBindingController.getCustomerName').as('name.get');
    Route.get('mask-mobile', 'CustomerSimBindingController.getMaskMobile').as('mobile.mask');
    Route.get('lock/status', 'CustomerSimBindingController.getAccountLockStatus').as('lock.status');

    Route.group(() => {
      Route.get('get-pan', 'CustomerSimBindingController.getCustomerMaskedPan').as('get.pan');
      Route.post('validate', 'CustomerSimBindingController.resetMpin').as('validate');
    })
      .prefix('reset')
      .as('reset');
  })
    .prefix('mpin')
    .as('mpin');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/sim-binding')
  .as('customer.v1.sim.binding');
