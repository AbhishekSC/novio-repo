import router from '@adonisjs/core/services/router';

const ApplicationLogsController = (): Promise<typeof import('#controllers/application_logs_controller')> =>
  import('#controllers/application_logs_controller');

router
  .group(() => {
    router.post('logs/application', [ApplicationLogsController, 'store']).as('store');
  })
  .prefix('api/v1')
  .as('api.v1');
