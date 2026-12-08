import { EventsList } from '@ioc:Adonis/Core/Event';
import MtuzoQueue from 'App/Queues/MtuzoQueue';

export default class MtuzoListner {
  public async handleCustomerWiseDealsCache(options: EventsList['cache:mtuzo-deals']): Promise<void> {
    await MtuzoQueue.send(options);
  }
}
