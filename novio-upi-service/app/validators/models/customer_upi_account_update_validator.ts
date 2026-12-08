import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const customerUpiAccountUpdateValidator = vine.create(
  vine.object({
    vpa: vine.string().optional(),
    accountType: vine.string().optional(),
    type: vine.string().optional(),
    isPrimary: vine.boolean().optional(),
    isNovioCard: vine.boolean().optional(),
  }),
);

customerUpiAccountUpdateValidator.messagesProvider = customMessages;
