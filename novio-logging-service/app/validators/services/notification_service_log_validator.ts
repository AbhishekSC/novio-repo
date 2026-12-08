import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const notificationServiceLogValidator = vine.create({
  eventId: vine.string().trim().optional(),
  service: vine.string().trim(),
  logType: vine.string().trim(),
  novioCode: vine.string().trim(),
  identifier: vine.string().trim(),
  status: vine.string().trim(),
  errorMessage: vine.string().nullable().optional(),
  responseTime: vine.number().optional(),
  request: vine.any().optional(),
  response: vine.any().optional(),
  producedAt: vine.string().trim(),
  metadata: vine.any().optional(),
});

notificationServiceLogValidator.messagesProvider = customMessages;
