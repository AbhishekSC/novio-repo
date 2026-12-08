import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const ConsumerRetryUpdateValidator = vine.create(
  vine.object({
    payload: vine.any().optional(),
    topic: vine.string().optional(),
    errorDetail: vine.string().optional(),
    error: vine.boolean().optional(),
    retryCount: vine.number().optional(),
    nextRetryAt: vine.any().optional(),
    meta: vine.any().optional(),
  }),
);
ConsumerRetryUpdateValidator.messagesProvider = customMessages;
