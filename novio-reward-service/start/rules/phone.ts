import { type FieldContext } from '@vinejs/vine/types';
import { Validator as FormatValidator } from 'format-utils';
import vine from '@vinejs/vine';

export type Options = {
  allowDummyMobile: boolean;
};

export async function phone(value: unknown, options: Options, field: FieldContext): Promise<void> {
  const newValue = (typeof value !== 'string' ? String(value) : value) as string;
  let isValid = FormatValidator.mobile(newValue);

  if (!isValid && options?.allowDummyMobile) {
    isValid = `${value}`.substring(0, 2) === '10' && `${value}`.length === 10;
  }

  if (!isValid) {
    field.report('Enter a valid mobile number', 'phone', field);
  }
}

export const phoneRule = vine.createRule(phone);
