import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BookingTransactionStatusEnum, BookingStatusEnum, CoinsEarnedStatusEnum } from 'App/Models/BookingTransaction';

export default class BookingTransactionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    transactionId: schema.number.optional(),
    rewardsTransactionId: schema.number.optional(),
    onArrivalOrderId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    onArrivalTransactionId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    utr: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    rrn: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    dateOfTravel: schema.date.optional({ format: 'yyyy-MM-dd' }),
    bookingReference: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    baseAmount: schema.number([rules.range(0, 10000000)]),
    convenienceFee: schema.number.optional([rules.range(0, 100000)]),
    discountAmount: schema.number.optional([rules.range(0, 10000000)]),
    baseFare: schema.number.optional([rules.range(0, 10000000)]),
    taxAmount: schema.number.optional([rules.range(0, 10000000)]),
    coinsRedeemed: schema.number.optional([rules.range(0, 1000000)]),
    coinsRefunded: schema.number.optional([rules.range(0, 1000000)]),
    amountRefunded: schema.number.optional([rules.range(0, 10000000)]),
    coinsRedeemedValue: schema.number.optional([rules.range(0, 10000000)]),
    finalAmount: schema.number([rules.range(0, 10000000)]),
    effectiveAmount: schema.number.optional([rules.range(0, 10000000)]),
    coinsEarnedStatus: schema.enum.optional(Object.values(CoinsEarnedStatusEnum)),
    coinsEarned: schema.number.optional([rules.range(0, 1000000)]),
    fulfillmentDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    coinsCreditedAt: schema.date.optional(),
    transactionStatus: schema.enum(Object.values(BookingTransactionStatusEnum)),
    bookingStatus: schema.enum.optional(Object.values(BookingStatusEnum)),
    flightDetails: schema.object.optional().anyMembers(),
    meta: schema.object.optional().anyMembers(),
    isSbmCoinUsageSynced: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'onArrivalOrderId.maxLength': 'OnArrival order ID cannot exceed {{ options.maxLength }} characters',
    'onArrivalTransactionId.maxLength': 'OnArrival transaction ID cannot exceed {{ options.maxLength }} characters',
    'utr.maxLength': 'UTR cannot exceed {{ options.maxLength }} characters',
    'rrn.maxLength': 'RRN cannot exceed {{ options.maxLength }} characters',
    'dateOfTravel.date': 'Invalid date of travel format',
    'bookingReference.maxLength': 'Booking reference cannot exceed {{ options.maxLength }} characters',
    'baseAmount.required': 'Base amount is required',
    'baseAmount.range': 'Base amount must be between {{ options.start }} and {{ options.stop }}',
    'convenienceFee.range': 'Convenience fee must be between {{ options.start }} and {{ options.stop }}',
    'discountAmount.range': 'Discount amount must be between {{ options.start }} and {{ options.stop }}',
    'baseFare.range': 'Base fare must be between {{ options.start }} and {{ options.stop }}',
    'taxAmount.range': 'Tax amount must be between {{ options.start }} and {{ options.stop }}',
    'coinsRedeemed.range': 'Coins redeemed must be between {{ options.start }} and {{ options.stop }}',
    'coinsRefunded.range': 'Coins refunded must be between {{ options.start }} and {{ options.stop }}',
    'amountRefunded.range': 'Amount refunded must be between {{ options.start }} and {{ options.stop }}',
    'coinsRedeemedValue.range': 'Coins redeemed value must be between {{ options.start }} and {{ options.stop }}',
    'finalAmount.required': 'Final amount is required',
    'finalAmount.range': 'Final amount must be between {{ options.start }} and {{ options.stop }}',
    'effectiveAmount.range': 'Effective amount must be between {{ options.start }} and {{ options.stop }}',
    'coinsEarnedStatus.enum': 'Invalid coins earned status',
    'coinsEarned.range': 'Coins earned must be between {{ options.start }} and {{ options.stop }}',
    'fulfillmentDate.date': 'Invalid fulfillment date format',
    'transactionStatus.required': 'Transaction status is required',
    'transactionStatus.enum': 'Invalid transaction status',
    'bookingStatus.enum': 'Invalid booking status',
  };
}
