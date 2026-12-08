import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const upiCustomerDetailCreateValidator = vine.create(
  vine.object({
    novioCode: vine.string().minLength(2).maxLength(20),
    mobile: vine.number().max(9999999999).optional(),
    upiStatus: vine.string().optional(),
    fullName: vine.string().minLength(2).maxLength(100).optional(),
    deviceInfo: vine
      .object({
        platform: vine.string().minLength(2).maxLength(100),
      })
      .optional(),
    cardSummary: vine
      .object({
        sbmStatus: vine.string().optional(),
        sbmCardNumber: vine.string().optional(),
        dcbStatus: vine.string().optional(),
        dcbCardNumber: vine.string().optional(),
        iobStatus: vine.string().optional(),
        iobCardNumber: vine.string().optional(),
        yesBankStatus: vine.string().optional(),
        yesBankCardNumber: vine.string().optional(),
      })
      .optional(),
  }),
);
upiCustomerDetailCreateValidator.messagesProvider = customMessages;
