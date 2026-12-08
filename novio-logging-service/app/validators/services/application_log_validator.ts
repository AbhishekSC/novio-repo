import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';
import { ApplicationLogLevelEnum, PlatformEnum } from '#contracts/enums/core';

export const applicationLogApiValidator = vine.create({
  platform: vine.enum(Object.values(PlatformEnum)),
  level: vine.enum(Object.values(ApplicationLogLevelEnum)),
  novioCode: vine.string().trim().optional(),
  identifier: vine.string().trim(),
  status: vine.string().trim(),
  errorMessage: vine.string().nullable().optional(),
  responseTime: vine.number().optional(),
  request: vine.any().optional(),
  response: vine.any().optional(),
  metadata: vine.any().optional(),
  producedAt: vine.string().trim().optional(),
});

applicationLogApiValidator.messagesProvider = customMessages;

export const applicationLogConsumerValidator = vine.create({
  eventId: vine.string().trim().optional(),
  service: vine.string().trim(),
  platform: vine.string().trim(),
  level: vine.string().trim(),
  novioCode: vine.string().trim().optional(),
  identifier: vine.string().trim(),
  status: vine.string().trim(),
  errorMessage: vine.string().nullable().optional(),
  responseTime: vine.number().optional(),
  request: vine.any().optional(),
  response: vine.any().optional(),
  producedAt: vine.string().trim(),
  metadata: vine.any().optional(),
});

applicationLogConsumerValidator.messagesProvider = customMessages;
