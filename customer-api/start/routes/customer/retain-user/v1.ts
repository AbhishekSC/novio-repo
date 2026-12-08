import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('user-retain', 'CreditCardUserRetentionController.retainUser').as('user.retain');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
