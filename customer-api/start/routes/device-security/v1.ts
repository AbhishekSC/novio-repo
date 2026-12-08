import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('security-check', 'DeviceSecurityCheckController.performDeviceSecurityCheck').as('security-check');
})
  .middleware(['caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
