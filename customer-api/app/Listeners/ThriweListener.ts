import { EventsList } from '@ioc:Adonis/Core/Event';
import ThriweQueue from 'App/Queues/ThriweQueue';

export default class ThriweListener {
  public async handlePurchaseValuePack(options: EventsList['thriwe:purchase_value_pack']): Promise<void> {
    await ThriweQueue.send(options);
  }
}
