import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerCommentRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    timelineId: schema.number(),
    remark: schema.string({ trim: true }, [rules.maxLength(250)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'timelineId.required': 'timelineId is required',
    'remark.required': 'Please provide valid remark',
    'remark.maxLength': ' Remark can be max {{ options.maxLength }} characters long',
  };
}
