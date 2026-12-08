import { type FieldContext } from '@vinejs/vine/types';
import { Validator as FormatValidator } from 'format-utils';
import vine from '@vinejs/vine';

export type Options = {
  individualOnly: boolean;
};

export async function pan(value: unknown, options: Options, field: FieldContext): Promise<void> {
  const valueToCheck = value as string;
  let isValid = FormatValidator.pan(valueToCheck);

  if (isValid && options?.individualOnly) {
    isValid = valueToCheck.charAt(3).toUpperCase() === 'P';
  }

  if (!isValid) {
    field.report('Enter a valid PAN number', 'pan', field);
  }
}

export const panRule = vine.createRule(pan);
