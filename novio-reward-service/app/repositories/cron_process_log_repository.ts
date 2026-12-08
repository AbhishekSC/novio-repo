import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import CronProcessLog from '#models/cron_process_log';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface ICronProcessLogRepository extends InstanceType<typeof LucidBaseRepository<CronProcessLog>> {}

@inject()
export default class CronProcessLogRepository
  extends LucidBaseRepository<CronProcessLog>
  implements ICronProcessLogRepository
{
  constructor() {
    super(CronProcessLog);
  }
}
