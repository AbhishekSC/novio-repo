import Route from '@ioc:Adonis/Core/Route';

// Screen view routes - works for both authenticated and discovery users
Route.group(() => {
  Route.get('can-refresh', 'CustomerScreenViewController.canRefreshScreen').as('can-refresh');
  Route.get('view', 'CustomerScreenViewController.getScreenViewData').as('screen-view');
  Route.get('bottom-navbar', 'CustomerScreenViewController.getBottomNavbar').as('bottom-navbar');
  Route.get('card-activation', 'CustomerScreenViewController.getCardActivationScreen').as('card-activation');
})
  .middleware(['customerOrGuestAuth', 'caseConverter'])
  .prefix('customer/v1/screen')
  .as('customer.v1.screen');
