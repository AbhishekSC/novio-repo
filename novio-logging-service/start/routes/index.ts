import router from '@adonisjs/core/services/router';
import { ResponseBuilder } from '#helpers/response';
import './application/index.ts';

const HealthChecksController = (): Promise<typeof import('#controllers/health_checks_controller')> =>
  import('#controllers/health_checks_controller');

router.get('/', [HealthChecksController, 'live']);
router.get('/health', [HealthChecksController, 'ready']);

router.any('*', async ({ response }) => {
  return response.status(404).send(ResponseBuilder.error(404, 'Route not found'));
});
