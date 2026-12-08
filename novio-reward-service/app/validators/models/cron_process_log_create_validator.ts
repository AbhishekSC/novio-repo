import { customMessages } from '#validators/messages/custom_messages';
import { sharedRules } from '#validators/rules/shared_rules';
import vine from '@vinejs/vine';

export const cronProcessLogCreateValidator = vine.create(
  vine.object({
    processName: vine.string().minLength(2).maxLength(100),
    processId: vine.string().minLength(2).maxLength(100),
    status: sharedRules.cronProcessLogStatus(),
    meta: vine.any().optional(),
    errorDetails: vine.any().optional(),
  }),
);
cronProcessLogCreateValidator.messagesProvider = customMessages;
