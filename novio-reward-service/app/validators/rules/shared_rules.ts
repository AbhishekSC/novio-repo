// app/validators/shared_rules.ts
import { CronProcessLogStatus } from '#types/db';
import vine from '@vinejs/vine';

/**
 * Reusable schema components to avoid code repetition
 * across your model validators.
 */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
export const sharedRules = {
  cronProcessLogStatus: () => vine.enum(Object.values(CronProcessLogStatus)),
};
