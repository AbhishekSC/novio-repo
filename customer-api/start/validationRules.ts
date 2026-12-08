/*
|--------------------------------------------------------------------------
| Preloaded File
|--------------------------------------------------------------------------
|
| Any code written inside this file will be executed during the application
| boot.
|
*/

import { ParsedRule, Rules, rules, schema, validator } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { Validator as FormatValidator } from 'format-utils';
import _ from 'lodash';
import { DateTime } from 'luxon';

validator.rule('phone', (value, [options], { pointer, arrayExpressionPointer, errorReporter }) => {
  let isValid = FormatValidator.mobile(value);

  if (!isValid && options?.allowDummyMobile) {
    isValid = `${value}`.substring(0, 2) === '10' && `${value}`.length === 10;
  }

  if (!isValid) {
    errorReporter.report(pointer, 'phone', 'Enter a valid mobile number', arrayExpressionPointer);
  }
});

validator.rule('name', (value, [options], { pointer, arrayExpressionPointer, errorReporter }) => {
  const maxLength = options?.maxLength || 50;

  const regex = /^[A-Za-z\s]{1,}[\']{0,1}[A-Za-z\s]{0,}$/;
  const name = regex.test(value);

  if (!name || value.trim().length > maxLength) {
    errorReporter.report(pointer, 'name', 'Enter a valid Name', arrayExpressionPointer);
  }
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
validator.rule('pan', (value: string, [options]: any, { pointer, arrayExpressionPointer, errorReporter }) => {
  let isValid = FormatValidator.pan(value);

  if (isValid && options?.individualOnly) {
    isValid = value.charAt(3).toUpperCase() === 'P';
  }

  if (!isValid) {
    errorReporter.report(pointer, 'pan', 'Enter a valid PAN number', arrayExpressionPointer);
  }
});

validator.rule('age', (value, [options], { pointer, arrayExpressionPointer, errorReporter }) => {
  const min = options?.min || 18;
  const max = options?.max || 100;

  const age = DateTime.local().startOf('day').diff(DateTime.fromISO(value), 'years').years;

  if (!age || age < min || age > max) {
    errorReporter.report(pointer, 'age', `Age should be between ${min} and ${max} years.`, arrayExpressionPointer);
  }
});

validator.rule('code', (value, [options], { pointer, arrayExpressionPointer, errorReporter }) => {
  const maxLength = options?.maxLength || 50;

  const regex = new RegExp(`^(?!_)[A-Z0-9_]{1,${maxLength}}(?<!_)$`);
  const code = regex.test(value);

  if (!code || value.length > maxLength) {
    errorReporter.report(pointer, 'code', 'Invalid code', arrayExpressionPointer);
  }
});

validator.rule('pincode', (value, _, { pointer, arrayExpressionPointer, errorReporter }) => {
  const isValid = FormatValidator.pincode(value);

  if (!isValid) {
    errorReporter.report(pointer, 'pincode', 'Enter a valid Pincode', arrayExpressionPointer);
  }
});

validator.rule('aadhaar', (value, _, { pointer, arrayExpressionPointer, errorReporter }) => {
  const isValid = FormatValidator.aadhaar(value);

  if (!isValid) {
    errorReporter.report(pointer, 'aadhaar', 'Enter a valid aadhaar number', arrayExpressionPointer);
  }
});

validator.rule('nameWithSpecialChar', (value, _, { pointer, arrayExpressionPointer, errorReporter }) => {
  const regex = /^[A-Za-z-& ]+$/;
  const name = regex.test(value);

  if (!name) {
    errorReporter.report(pointer, 'name', 'Enter a valid Name', arrayExpressionPointer);
  }
});

validator.rule(
  'emailList',
  async (value: string, _, { pointer, arrayExpressionPointer, errorReporter, mutate }) => {
    const validatedList = [];
    for (const email of value.split(',')) {
      try {
        const validated = await validator.validate({
          schema: schema.create({
            email: schema.string({ trim: true }, [rules.email(), rules.normalizeEmail({ gmailRemoveDots: false })]),
          }),
          data: { email },
          cacheKey: 'emailList-validator',
        });
        validatedList.push(validated.email);
      } catch (error) {
        errorReporter.report(pointer, 'integer', 'Enter a valid comma separated email list', arrayExpressionPointer);
        return;
      }
    }
    mutate(validatedList.join(','));
  },
  () => {
    return {
      async: true,
      compiledOptions: {},
    };
  },
);

validator.rule(
  'stringNotEqualToField',
  (
    value: string,
    [options]: Parameters<Rules['stringNotEqualToField']>,
    { field, pointer, arrayExpressionPointer, errorReporter, root },
  ) => {
    if (options.fieldToCompare && root[options.fieldToCompare]) {
      const currentField = _.startCase(field);
      const fieldToCompare = _.startCase(options.fieldToCompare);
      const valueToCompare = root[options.fieldToCompare];
      if (value.toLowerCase() === valueToCompare.toLowerCase()) {
        errorReporter.report(
          pointer,
          'stringNotEqualToField.equal',
          `${fieldToCompare} and ${currentField} cannot be same`,
          arrayExpressionPointer,
        );
      }
      if (options.checkLength && value.length === 1 && valueToCompare.length === 1) {
        errorReporter.report(
          pointer,
          'stringNotEqualToField.length',
          `Minimum 2 characters required in either ${options.fieldToCompare} or ${field}.`,
          arrayExpressionPointer,
        );
      }
    }
  },
);

validator.rule('integer', (value: number, _, { pointer, arrayExpressionPointer, errorReporter }) => {
  const isValid = Number.isInteger(value);

  if (!isValid) {
    errorReporter.report(pointer, 'integer', 'Enter a valid integer value', arrayExpressionPointer);
  }
});

validator.rule(
  'panLimit',
  async (
    value: string,
    compiledOptions: { excludeCustomerIdRef?: string },
    { pointer, arrayExpressionPointer, errorReporter, refs },
  ) => {
    const maxLimit = Utils.MAX_MOBILE_PAN_MAPPING_COUNT;
    const excludeCustomerId = compiledOptions?.excludeCustomerIdRef
      ? Number(refs[compiledOptions.excludeCustomerIdRef]?.value)
      : undefined;

    const query = Customer.query().where('pan', value);

    if (excludeCustomerId) {
      query.whereNot('id', excludeCustomerId);
    }

    const [{ count }] = await query.pojo<CountType>().count('*');

    if (count >= maxLimit) {
      errorReporter.report(
        pointer,
        'panLimit',
        `This PAN is already registered with maximum allowed customers`,
        arrayExpressionPointer,
      );
    }
  },
  ([options]): Partial<ParsedRule<{ excludeCustomerIdRef?: string }>> => {
    const excludeCustomerIdRef = options?.excludeCustomerId?.__$isRef ? options?.excludeCustomerId?.key : null;
    return {
      async: true,
      compiledOptions: { excludeCustomerIdRef },
    };
  },
);

validator.rule('fullName', (value: string, _, { pointer, arrayExpressionPointer, errorReporter }) => {
  const words = value.trim().split(' ');
  if (words.length < 2) {
    errorReporter.report(pointer, 'fullName', `Please provide full name`, arrayExpressionPointer);
  }
});
