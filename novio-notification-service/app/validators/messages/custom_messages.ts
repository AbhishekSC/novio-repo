import { SimpleMessagesProvider } from '@vinejs/vine';

/**
 * Global messages provider translated into clean, generic terminology.
 */
export const customMessages = new SimpleMessagesProvider({
  required: 'The {{ field }} field is mandatory.',
  string: 'The {{ field }} field must be a valid text string.',
  email: 'Please provide a valid email address.',
  fixedLength: 'The {{ field }} must be exactly {{ expectedLength }} characters long.',
  confirmed: 'The {{ field }} confirmation does not match.',
  minLength: 'The {{ field }} must contain at least {{ min }} characters.',
  unique: 'This {{ field }} has already been taken.',
  enum: 'The {{ field }} must be one of the following values: {{ allowedValues }}.',
  number: 'The {{ field }} must be a valid number.',
  boolean: 'The {{ field }} must be true or false.',
  array: 'The {{ field }} must be an array.',
  object: 'The {{ field }} must be an object.',
});
