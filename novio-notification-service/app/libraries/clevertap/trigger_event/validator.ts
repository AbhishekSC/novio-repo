import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';
import { NotificationTypeEnum } from '../contracts/enum/index.js';

export const Validator = vine.create(
  vine.object({
    type: vine.enum(Object.values(NotificationTypeEnum)),
    timestamp: vine.number(),
    eventName: vine.string().trim(),
    identity: vine.string().trim().minLength(1).maxLength(100),
    eventData: vine.any().optional(),
  }),
);
Validator.messagesProvider = customMessages;
