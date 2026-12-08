import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { IOB_LIEN_TYPES } from '../../contracts/constant/index';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    // RequestUUID: Length 16-32
    requestUuid: schema.string({ trim: true }, [rules.minLength(16), rules.maxLength(32)]),
    // ChannelId: Length 3-10, Mandatory
    channelId: schema.string({ trim: true }, [rules.minLength(3), rules.maxLength(10)]),
    // RequestID: Length 1-30
    requestId: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(30)]),
    // checkerID: Length 5-15
    checkerId: schema.string({ trim: true }, [rules.minLength(5), rules.maxLength(15)]),
    // makerID: Length 1-15
    makerId: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(15)]),
    // userID: Length 1-10
    userId: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(10)]),
    // lienType: Length 1-10, M for Mark, U for Unmark
    lienType: schema.enum(Object.values(IOB_LIEN_TYPES)),
    // blockAmount: Length 1-10 (string format as per API spec)
    blockAmount: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(10)]),
    // accountNumber: Length 1-10
    accountNumber: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(20)]),
    // reason: Length 1-12
    reason: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(12)]),
    // blockId: Length 1-10 (Required for Unmark operation)
    blockId: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestUuid.required': 'Request UUID is required',
    'requestUuid.minLength': 'Request UUID must be at least 16 characters',
    'requestUuid.maxLength': 'Request UUID must not exceed 32 characters',
    'channelId.required': 'Channel ID is required',
    'channelId.minLength': 'Channel ID must be at least 3 characters',
    'channelId.maxLength': 'Channel ID must not exceed 10 characters',
    'requestId.required': 'Request ID is required',
    'requestId.minLength': 'Request ID must be at least 1 character',
    'requestId.maxLength': 'Request ID must not exceed 30 characters',
    'checkerId.required': 'Checker ID is required',
    'checkerId.minLength': 'Checker ID must be at least 5 characters',
    'checkerId.maxLength': 'Checker ID must not exceed 15 characters',
    'makerId.required': 'Maker ID is required',
    'makerId.minLength': 'Maker ID must be at least 1 character',
    'makerId.maxLength': 'Maker ID must not exceed 15 characters',
    'userId.required': 'User ID is required',
    'userId.minLength': 'User ID must be at least 1 character',
    'userId.maxLength': 'User ID must not exceed 10 characters',
    'lienType.required': 'Lien type is required',
    'lienType.enum': 'Lien type must be M (Mark) or U (Unmark)',
    'blockAmount.required': 'Block amount is required',
    'blockAmount.minLength': 'Block amount must be at least 1 character',
    'blockAmount.maxLength': 'Block amount must not exceed 10 characters',
    'accountNumber.required': 'Account number is required',
    'accountNumber.minLength': 'Account number must be at least 1 character',
    'accountNumber.maxLength': 'Account number must not exceed 20 characters',
    'reason.required': 'Reason is required',
    'reason.minLength': 'Reason must be at least 1 character',
    'reason.maxLength': 'Reason must not exceed 12 characters',
    'blockId.maxLength': 'Block ID must not exceed 10 characters',
  };
}
