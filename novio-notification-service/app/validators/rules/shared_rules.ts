import vine from '@vinejs/vine';

/**
 * Reusable schema components to avoid code repetition
 * across your model validators.
 */

export const sharedRules = {
  id: vine.number(),
};
