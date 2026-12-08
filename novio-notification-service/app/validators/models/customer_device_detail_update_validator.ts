import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const CustomerDeviceDetailUpdateValidator = vine.create(
  vine.object({
    deviceId: vine.string().optional(),
    token: vine.string().optional(),
    platform: vine.string().optional(),
    appVersion: vine.string().optional(),
    osVersion: vine.string().optional(),
  }),
);
CustomerDeviceDetailUpdateValidator.messagesProvider = customMessages;
