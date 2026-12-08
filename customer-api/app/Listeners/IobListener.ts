import { EventsList } from '@ioc:Adonis/Core/Event';
import IobQueue from 'App/Queues/IobQueue';

export default class IobListener {
  public async handleCustomerPrecheck(options: EventsList['iob:customer_precheck']): Promise<void> {
    const { appVersion, ...restOptions } = options;
    await IobQueue.send({ ...restOptions, params: { appVersion } });
  }

  public async handleNtbProfileCheck(options: EventsList['iob:ntb_profile_check']): Promise<void> {
    await IobQueue.send(options);
  }

  public async handleEtbCustomerProcessing(options: EventsList['iob:process_etb_customer']): Promise<void> {
    await IobQueue.send(options);
  }
}
