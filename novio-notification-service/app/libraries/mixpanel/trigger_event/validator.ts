import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const Validator = vine.create(
  vine.object({
    event: vine.string().trim(),
    properties: vine.any().optional(),
  }),
);
Validator.messagesProvider = customMessages;
