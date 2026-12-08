import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const customerUpiAccountCreateValidator = vine.create(
  vine.object({
    novioCode: vine.string().minLength(2).maxLength(100),
    vpa: vine.string().minLength(2).maxLength(100),
    accountType: vine.string().minLength(2).maxLength(100),
    type: vine.string().minLength(2).maxLength(100),
    isPrimary: vine.boolean(),
    isNovioCard: vine.boolean(),
  }),
);

customerUpiAccountCreateValidator.messagesProvider = customMessages;
