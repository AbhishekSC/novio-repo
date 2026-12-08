import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { NovioScoreApiStatusEnum, NovioScoreStepEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class NovioScoreRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([
      rules.exists({ table: Customer.table, column: 'id' }),
      rules.requiredWhen('step', 'in', [NovioScoreStepEnum.GENERATE_VIDEO]),
    ]),
    adminId: schema.number.optional([
      rules.exists({ table: 'tbl_admins', column: 'id' }),
      rules.requiredWhen('step', 'in', [NovioScoreStepEnum.GENERATE_AUDIO]),
    ]),
    step: schema.enum(Object.values(NovioScoreStepEnum)),
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    status: schema.enum(Object.values(NovioScoreApiStatusEnum)),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please provide a valid customer id',
    'adminId.exists': 'Please provide a valid admin id',
    'customerId.requiredWhen': 'Customer id is required for this step',
    'adminId.requiredWhen': 'Admin id is required for this step',
    'step.required': 'Step is required',
    'step.enum': 'Provide a valid step',
    'status.required': 'Status is required',
    'status.enum': 'Provide a valid status',
  };
}
