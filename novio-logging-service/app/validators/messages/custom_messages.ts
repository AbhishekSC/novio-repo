import { SimpleMessagesProvider } from '@vinejs/vine';

/**
 * Global custom error messages provider for log schema validation.
 */
export const customMessages = new SimpleMessagesProvider({
  required: 'The {{ field }} field is mandatory in log payload.',
  string: 'The {{ field }} field must be a valid text string.',
  enum: 'The {{ field }} must be one of the allowed values: {{ allowedValues }}.',
  number: 'The {{ field }} must be a valid numeric value.',
  object: 'The {{ field }} must be a valid object.',
});
