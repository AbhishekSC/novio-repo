import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('sim-binding/callback', 'KaleyraController.callback').as('sim-binding.callback');
})
  .prefix('kaleyra')
  .as('kaleyra');
