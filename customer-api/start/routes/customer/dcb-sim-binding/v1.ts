import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('initiate', 'DcbSpenseSimBindingController.initiate').as('initiate');
  Route.post('bind', 'DcbSpenseSimBindingController.bind').as('bind');
  Route.get('status', 'DcbSpenseSimBindingController.status').as('status');

  Route.group(() => {
    Route.get('setup', 'DcbSpenseSimBindingController.setupMpin').as('setup');
    Route.post('validate', 'DcbSpenseSimBindingController.validateMpin').as('validate');
    Route.get('register-biometric', 'DcbSpenseSimBindingController.registerBiometric').as('register.biometric');
    Route.get('lock/status', 'DcbSpenseSimBindingController.getAccountLockStatus').as('lock.status');

    Route.group(() => {
      Route.post('validate', 'DcbSpenseSimBindingController.resetMpin').as('validate');
    })
      .prefix('reset')
      .as('reset');
  })
    .prefix('mpin')
    .as('mpin');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/dcb-sim-binding')
  .as('customer.v1.dcb.sim.binding');
