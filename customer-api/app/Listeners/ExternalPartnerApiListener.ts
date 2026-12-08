import { EventsList } from '@ioc:Adonis/Core/Event';
import ExternalPartnerApiQueue from 'App/Queues/ExternalPartnerApiQueue';

export default class ExternalPartnerApiListener {
  public async handleExternalPartnerApiLog(options: EventsList['external-partner:api-log']): Promise<void> {
    await ExternalPartnerApiQueue.send(options);
  }
}
