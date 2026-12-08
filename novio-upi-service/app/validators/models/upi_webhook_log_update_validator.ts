import { customMessages } from '#validators/messages/custom_messages';
import vine from '@vinejs/vine';

export const upiWebhookLogUpdateValidator = vine.create({
  responseEncrypted: vine.any().optional(),
  response: vine.any().optional(),
  processed: vine.boolean().optional(),
  processedAt: vine.any().dateTime().optional(),
  error: vine.boolean().optional(),
  errorAt: vine.any().dateTime().optional(),
  errorDetails: vine.string().optional(),
  isTransactionProcessed: vine.boolean().optional(),
  retryCount: vine.number().optional(),
});

upiWebhookLogUpdateValidator.messagesProvider = customMessages;
