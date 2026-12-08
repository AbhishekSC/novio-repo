import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const Validator = vine.create(
  vine.object({
    token: vine.string(),
    distinctId: vine.string().trim().minLength(1).maxLength(50),
    profileData: vine.any().optional(),
  }),
);
Validator.messagesProvider = customMessages;
