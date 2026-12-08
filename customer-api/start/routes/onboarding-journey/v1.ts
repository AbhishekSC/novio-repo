import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('onboarding-journey', 'OnboardingJourneyController.getJourneyByType').as('onboardingJourney');
})
  .middleware(['caseConverter'])
  .prefix('customer/v1')
  .as('customer.v1');
