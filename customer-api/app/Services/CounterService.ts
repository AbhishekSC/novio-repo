import _ from 'lodash';

import Utils from 'App/Utils/Utils';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Counter from 'App/Models/Counter';

class CounterService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
  public async increment(meta: any, initial?: number): Promise<number> {
    const hash = this.getHash(meta);
    let counter = await Counter.findBy('hash', hash);
    if (counter) {
      counter.value++;
      await counter.save();
      return counter.value;
    }
    counter = await Counter.create({
      hash,
      meta,
      value: (initial || 0) + 1,
    });
    return counter.value;
  }

  public async get(meta: Record<string, unknown>, value = 1): Promise<number> {
    const hash = this.getHash(meta);
    let counter = await Counter.findBy('hash', hash);
    if (!counter) {
      counter = await Counter.create({
        hash,
        meta,
        value,
      });
    }
    return counter.value;
  }

  public async set(meta: Record<string, unknown>, value: number): Promise<number> {
    const hash = this.getHash(meta);
    const counter = await Counter.updateOneBy({ hash }, { value });
    if (!counter) {
      throw new UnProcessableException('Counter not found');
    }
    return counter.value;
  }

  private getHash(meta: Record<string, unknown>): string {
    const sorted = _(meta).toPairs().sortBy(0).fromPairs().value();
    return Utils.hash(JSON.stringify(sorted));
  }
}

export default new CounterService();
