import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import { dateTime } from '#start/rules/date_time';
import { pan } from '#start/rules/pan';
import { phone } from '#start/rules/phone';

type ReportCall = {
  message: string;
  rule: string;
};

const makeField = (): {
  reports: ReportCall[];
  field: {
    report: (message: string, rule: string) => void;
  };
} => {
  const reports: ReportCall[] = [];

  return {
    reports,
    field: {
      report: (message: string, rule: string): void => {
        reports.push({ message, rule });
      },
    },
  };
};

test.group('custom validation rules', () => {
  test('dateTime reports invalid, future, and past date violations', async () => {
    const invalid = makeField();
    await dateTime('2026-07-29', {}, invalid.field as never);

    const future = makeField();
    await dateTime(DateTime.now().minus({ minutes: 1 }), { afterNow: true }, future.field as never);

    const past = makeField();
    await dateTime(DateTime.now().plus({ minutes: 1 }), { beforeNow: true }, past.field as never);

    assert.equal(invalid.reports[0].rule, 'dateTime.invalid');
    assert.equal(future.reports[0].rule, 'dateTime.afterNow');
    assert.equal(past.reports[0].rule, 'dateTime.beforeNow');
  });

  test('dateTime accepts valid dates inside the configured direction', async () => {
    const future = makeField();
    await dateTime(DateTime.now().plus({ minutes: 1 }), { afterNow: true }, future.field as never);

    const past = makeField();
    await dateTime(DateTime.now().minus({ minutes: 1 }), { beforeNow: true }, past.field as never);

    assert.equal(future.reports.length, 0);
    assert.equal(past.reports.length, 0);
  });

  test('pan validates standard and individual-only PAN values', async () => {
    const valid = makeField();
    await pan('AAAPA1234A', { individualOnly: false }, valid.field as never);

    const individual = makeField();
    await pan('ABCPP1234F', { individualOnly: true }, individual.field as never);

    const invalidIndividual = makeField();
    await pan('ABCBC1234F', { individualOnly: true }, invalidIndividual.field as never);

    assert.equal(valid.reports.length, 0);
    assert.equal(individual.reports.length, 0);
    assert.equal(invalidIndividual.reports[0].rule, 'pan');
  });

  test('phone validates real, dummy, numeric, and invalid mobile values', async () => {
    const valid = makeField();
    await phone(9876543210, { allowDummyMobile: false }, valid.field as never);

    const dummy = makeField();
    await phone('1012345678', { allowDummyMobile: true }, dummy.field as never);

    const invalid = makeField();
    await phone('1012345678', { allowDummyMobile: false }, invalid.field as never);

    assert.equal(valid.reports.length, 0);
    assert.equal(dummy.reports.length, 0);
    assert.equal(invalid.reports[0].rule, 'phone');
  });
});
