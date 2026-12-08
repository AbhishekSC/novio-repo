import router from '@adonisjs/core/services/router';
import { middleware } from '#start/kernel';

const UpiController = (): Promise<typeof import('#controllers/upi_controller')> =>
  import('#controllers/upi_controller');

router
  .group(() => {
    router.get('initiate', [UpiController, 'initiate']).use(middleware.caseConverter()).as('initiate');
    router.post('event', [UpiController, 'OliveUpiEvent']).use(middleware.caseConverter()).as('event.logs');
  })
  .prefix('customer/v1/upi')
  .as('customer.v1.upi');

router
  .group(() => {
    router.post('/:urlType/:transactionId', [UpiController, 'consumeWebhook']).use(middleware.caseConverter());
  })
  .prefix('notification')
  .as('olive-upi/notification');
