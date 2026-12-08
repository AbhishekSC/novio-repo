import Route from '@ioc:Adonis/Core/Route';
import Utils from 'App/Utils/Utils';

if (!Utils.isProduction()) {
  Route.group(() => {
    Route.get('swagger.json', 'SwaggerController.specs').as('specs');
    Route.get('/:fileName?', 'SwaggerController.ui').as('ui');
  })
    .prefix('docs')
    .as('docs');
}
