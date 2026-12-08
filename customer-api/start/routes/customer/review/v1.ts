import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('', 'CustomerReviewController.addCustomerReview').as('review');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/review')
  .as('customer.v1.review');
