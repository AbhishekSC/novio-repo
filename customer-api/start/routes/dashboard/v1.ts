import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('', 'CustomerDashboardController.getDashboard').as('details');
  Route.get('needs-attention', 'CustomerDashboardController.needsAttention').as('needs-attention');
  Route.get('nav-urls', 'CustomerDashboardController.getNavUrls').as('nav-url');
  Route.post('d2c-resume-journey', 'CustomerDashboardController.d2cResumeJourney').as('d2c-resume-journey');
  Route.post('get-token-url', 'CustomerDashboardController.getTokenUrl').as('get-token-url');
  Route.get('nav-bar', 'CustomerDashboardController.getNavbar').as('nav-bar');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/dashboard')
  .as('customer.v1.dashboard');
