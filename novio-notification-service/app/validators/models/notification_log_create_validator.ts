import { NotificationStatusEnum } from '#contracts/enums/core';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const NotificationLogCreateValidator = vine.create(
  vine.object({
    eventId: vine.string().optional(),
    idempotencyKey: vine.string().optional(),
    channel: vine.enum(Object.values(NotificationChannelEnum)),
    novioCode: vine.string(),
    timestamp: vine.number().optional(),
    type: vine.string().optional(),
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
NotificationLogCreateValidator.messagesProvider = customMessages;
