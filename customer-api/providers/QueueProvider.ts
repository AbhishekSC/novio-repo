import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';

export default class QueueProvider {
  public static needsApplication = true;

  constructor(protected app: ApplicationContract) {}

  public register(): void {
    // Register your own bindings
  }

  public async boot(): Promise<void> {
    // IoC container is ready

    const { default: Utils } = await import('App/Utils/Utils');

    if (Utils.toBoolean(Env.get('RUN_CONSUMER_WITH_HTTP_SERVER'))) {
      const { default: QueueService } = await import('App/Services/QueueService');
      QueueService.startQueue().catch();
    }
  }

  public async shutdown(): Promise<void> {
    // Cleanup, since app is going down
    const { default: QueueService } = await import('App/Services/QueueService');
    await QueueService.stopQueue();
  }

  public ready(): void {
    // App is ready
  }
}
