import { EventsList } from '@ioc:Adonis/Core/Event';
import PayuQueue from '../Queues/PayuQueue';

export default class PayuListener {
  public async handlePayUCallback(options: EventsList['payu:transaction_callback']): Promise<void> {
    await PayuQueue.send(options.payuCallbackResponse);
  }
}
