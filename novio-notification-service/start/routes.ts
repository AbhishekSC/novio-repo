/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { ResponseBuilder } from '#helpers/response';
import router from '@adonisjs/core/services/router';

router.get('/', async () => {
  return { success: true };
});

router.any('*', async ({ response }) => {
  return response.status(404).send(ResponseBuilder.error(404, 'Route not found'));
});
