import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const CustomerDeviceDetailCreateValidator = vine.create(
  vine.object({
    deviceId: vine.string(),
    token: vine.string(),
    platform: vine.string(),
    appVersion: vine.string().optional(),
    osVersion: vine.string().optional(),
    novioCode: vine.string(),
  }),
);
CustomerDeviceDetailCreateValidator.messagesProvider = customMessages;
