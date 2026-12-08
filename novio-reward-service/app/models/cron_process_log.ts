import { CronProcessLogSchema } from '#database/schema';
import CommonHelper from '#helpers/common';
import { beforeCreate } from '@adonisjs/lucid/orm';

export default class CronProcessLog extends CronProcessLogSchema {
  generateUniqueId(length = 20): string {
    return CommonHelper.uniqueString(length);
  }

  @beforeCreate()
  static async generateId(model: CronProcessLog): Promise<void> {
    model.id = model.id ?? model.generateUniqueId();
  }
}
