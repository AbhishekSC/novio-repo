import { VineAny, VineNumber, VineString } from '@vinejs/vine';
import { type Options as PanOptions, panRule } from './rules/pan.js';
import { type Options as PhoneOptions, phoneRule } from './rules/phone.js';
import { type Options as DateTimeOptions, dateTimeRule } from './rules/date_time.js';

declare module '@vinejs/vine' {
  interface VineString {
    pan(options?: PanOptions): this;
  }
  interface VineAny {
    dateTime(options?: DateTimeOptions): this;
  }
  interface VineNumber {
    phone(options?: PhoneOptions): this;
  }
}

VineString.macro('pan', function (this: VineString, options: PanOptions) {
  return this.use(panRule(options ?? { individualOnly: false }));
});

VineAny.macro('dateTime', function (this: VineAny, options?: DateTimeOptions) {
  return this.use(dateTimeRule(options ?? {}));
});

VineNumber.macro('phone', function (this: VineNumber, options?: PhoneOptions) {
  return this.use(phoneRule(options ?? { allowDummyMobile: false }));
});
