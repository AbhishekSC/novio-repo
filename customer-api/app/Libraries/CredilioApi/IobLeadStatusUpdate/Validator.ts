import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { IobSubStatusDisplayMapping } from 'Contracts/constants/Iob';
import { IobStatusEnum } from 'Contracts/enums/Iob';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.number(),
    data: schema.object().members({
      current: schema.enum(Object.values(IobStatusEnum)),
      subStatus: schema.enum.nullableAndOptional(Object.values(IobSubStatusDisplayMapping)),
      bankApplicationReferenceNo: schema.string.optional(),
      cardIssuedDate: schema.string.optional(),
      pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
      fullName: schema.string.optional({ trim: true }),
      lastName: schema.string.optional({ trim: true }),
      creditCardVariant: schema.string.optional({ trim: true }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application Id is required',
    'data.current.required': 'Status is required',
  };
}
