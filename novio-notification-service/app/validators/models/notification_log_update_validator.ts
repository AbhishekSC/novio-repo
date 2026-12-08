import { NotificationStatusEnum } from '#contracts/enums/core';
import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const NotificationLogUpdateValidator = vine.create(
  vine.object({
    status: vine.enum(Object.values(NotificationStatusEnum)).optional(),
    version: vine.number().optional(),
    request: vine.any().optional(),
    response: vine.any().optional(),
    errorDetails: vine.string().optional(),
    requestRaw: vine.string().optional(),
    responseRaw: vine.string().optional(),
    responseTime: vine.number().optional(),
    retryCount: vine.number().optional(),
    nextRetryAt: vine.number().optional(),
    meta: vine.any().optional(),
  }),
);
NotificationLogUpdateValidator.messagesProvider = customMessages;
