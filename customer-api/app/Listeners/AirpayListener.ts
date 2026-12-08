import { EventsList } from '@ioc:Adonis/Core/Event';
import AirpayQueue from 'App/Queues/AirpayQueue';

export default class AirpayListener {
  public async handleAirpayCallback(options: EventsList['airpay:transaction_callback']): Promise<void> {
    await AirpayQueue.send(options.airpayCallbackResponse);
  }
}
