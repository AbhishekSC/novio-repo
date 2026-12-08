import { type FieldContext } from '@vinejs/vine/types';
import vine from '@vinejs/vine';
import { DateTime } from 'luxon';

export type Options = {
  afterNow?: boolean;
  beforeNow?: boolean;
};

export async function dateTime(value: unknown, options: Options, field: FieldContext): Promise<void> {
  if (!(value instanceof DateTime) || !value.isValid) {
    field.report('The {{ field }} must be a valid Luxon DateTime object', 'dateTime.invalid', field);
    return;
  }

  const date = value as DateTime;
  const now = DateTime.now();

  if (options?.afterNow && date <= now) {
    field.report('The {{ field }} must be a future date and time', 'dateTime.afterNow', field);
  }

  if (options?.beforeNow && date >= now) {
    field.report('The {{ field }} must be a past date and time', 'dateTime.beforeNow', field);
  }
}

export const dateTimeRule = vine.createRule(dateTime);
