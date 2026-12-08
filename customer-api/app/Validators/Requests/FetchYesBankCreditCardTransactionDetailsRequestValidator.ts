import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class FetchYesBankCreditCardTransactionDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    txnStartDate: schema.date({ format: 'dd-mm-yyyy' }),
    txnEndDate: schema.date({ format: 'dd-mm-yyyy' }),
    startSequenceNumber: schema.number([rules.range(0, 99999)]),
    partnerReferenceNumber: schema.string({ trim: true }),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'txnStartDate.required': 'txnStartDate is required',
    'txnEndDate.required': 'txnEndDate is required',
    'startSequenceNumber.required': 'startSequenceNumber is required',
    'partnerReferenceNumber.required': 'partnerReferenceNumber is required',
    'cardType.enum': 'cardType must be one of the following values: ' + Object.values(YesBankCardTypeEnum).join(', '),
  };
}
