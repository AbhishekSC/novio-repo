import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import Customer from 'App/Models/Customer';
import SbmRewardsQueueLog from 'App/Models/SbmRewardsQueueLog';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';

export default class SpenseRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SpenseRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    step: schema.enum(Object.values(SpenseStepEnum)),
    module: schema.enum.nullableAndOptional(Object.values(SpenseModuleEnum)),
    // No longer a real local FK for post-migration burns — the voucher
    // purchase and its RewardsTransaction row now live entirely in
    // reward-service, so this is just an informational reference id, not
    // something to validate against novio-api's own (no-longer-written-to)
    // RewardsTransaction table. Without this change, every post-migration
    // burn attempt (success or failure) silently fails to log at all.
    rewardsTransactionId: schema.number.optional(),
    sbmRewardsQueueLogId: schema.number.optional([rules.exists({ table: SbmRewardsQueueLog.table, column: 'id' })]),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    status: schema.enum.nullableAndOptional(Object.values(ResponseStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is a required field',
    'step.required': 'Step id is required',
    'step.enum': 'Please enter a valid step',
    'module.enum': 'Please enter a valid module',
    'customerId.exists': 'Please Enter a valid customer id',
    'sbmRewardsQueueLogId.exists': 'Please Enter a valid SBM rewards queue log id',
    'status.enum': 'Please enter a valid status',
  };
}
