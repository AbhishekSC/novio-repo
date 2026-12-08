import vine from '@vinejs/vine';
import { customMessages } from '#validators/messages/custom_messages';

export const Validator = vine.create({
  mobile: vine.string(),
  merchantId: vine.string(),
  merchantChannelId: vine.string(),
  subMerchantId: vine.string(),
  mccCode: vine.string().optional(),
  uniqueCustomerId: vine.string(),
  timestamp: vine.string(),
  uniqueTransactionId: vine.string(),
  merchantChecksum: vine.string(),
});

Validator.messagesProvider = customMessages;
