import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CredilioGildMisCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    tenant: schema.string.optional({ trim: true }),
    reportDate: schema.date(),
    contactNumber: schema.number([rules.phone()]),
    creditLimitRange: schema.string.nullable({ trim: true }),
    gender: schema.string.optional({ trim: true }, [rules.maxLength(1)]),
    pincode: schema.number.optional([rules.range(100000, 999999)]),
    maritalStatus: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    ageBucket: schema.string.optional({ trim: true }, [rules.maxLength(5)]),
    topUpFdCount: schema.number.optional(),
    topUpFdCountInCurrentMonth: schema.number.optional(),
    cardIssueDate: schema.date.optional(),
    statusChangeDate: schema.date.optional(),
    billGeneratedDate: schema.string.optional({}, [rules.regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)]),
    physicalCard: schema.number.optional([rules.range(0, 1)]),
    virtualCard: schema.number.optional([rules.range(0, 1)]),
    activeCard: schema.number.optional([rules.range(0, 1)]),
    closed: schema.number.optional([rules.range(0, 1)]),
    replaced: schema.number.optional([rules.range(0, 1)]),
    firstTransactionDone: schema.string.optional({ trim: true }, [rules.maxLength(1)]),
    transactionDoneInCurrentMonth: schema.string.optional({ trim: true }, [rules.maxLength(1)]),
    transactionAmountInCurrentMonthRange: schema.string.optional({ trim: true }),
    atmAmountInCurrentMonthRange: schema.string.optional({ trim: true }),
    atmCountInCurrentMonth: schema.number.optional(),
    ecomPosAmountInCurrentMonthRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    ecomPosCountInCurrentMonth: schema.number.optional(),
    creditAmountInCurrentMonthRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    transactionDoneInPreviousMonth: schema.string.optional({ trim: true, length: 1 }),
    transactionAmountInPreviousMonthRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    atmAmountInPreviousMonthRange: schema.string.optional({ trim: true }),
    atmCountInPreviousMonth: schema.number.optional(),
    ecomPosAmountInPreviousMonthRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    ecomPosCountInPrevMonth: schema.number.optional(),
    creditAmountInPreviousMonthRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    totalOutstandingRange: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    pendingAmountStatus: schema.string.optional({ trim: true }),
    isSmt: schema.boolean.optional(),

    isValid: schema.boolean.optional(),
    batchId: schema.number(),
    daysPastDue: schema.number.optional(),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
