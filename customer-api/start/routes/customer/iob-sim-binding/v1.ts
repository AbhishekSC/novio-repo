import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('initiate', 'IobSimBindingController.initiate').as('initiate');
  Route.post('bind', 'IobSimBindingController.bind').as('bind');
  Route.get('status', 'IobSimBindingController.status').as('status');

  Route.group(() => {
    Route.get('setup', 'IobSimBindingController.setupMpin').as('setup');
    Route.post('validate', 'IobSimBindingController.validateMpin').as('validate');
    Route.get('register-biometric', 'IobSimBindingController.registerBiometric').as('register.biometric');
    Route.get('lock/status', 'IobSimBindingController.getAccountLockStatus').as('lock.status');

    Route.group(() => {
      Route.post('validate', 'IobSimBindingController.resetMpin').as('validate');
    })
      .prefix('reset')
      .as('reset');
  })
    .prefix('mpin')
    .as('mpin');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/iob-sim-binding')
  .as('customer.v1.iob.sim.binding');
