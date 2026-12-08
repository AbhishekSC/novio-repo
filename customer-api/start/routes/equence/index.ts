import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('sim-binding/callback', 'EquenceController.callback').as('sim-binding.callback');
})
  .prefix('equence')
  .as('equence');
