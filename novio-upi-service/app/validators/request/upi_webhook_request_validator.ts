import vine from '@vinejs/vine';
import { customMessages } from '#validators/messages/custom_messages';
import { UpiUrlTypeEnum } from '#contracts/enums/upi';

export const UpiWebhookRequestValidator = vine.create({
  transactionId: vine.string().optional(),
  urlType: vine.enum(Object.values(UpiUrlTypeEnum)),
});

UpiWebhookRequestValidator.messagesProvider = customMessages;
