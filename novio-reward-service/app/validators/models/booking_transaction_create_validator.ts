import vine from '@vinejs/vine';
import { BookingTransactionStatusEnum, BookingStatusEnum, CoinsEarnedStatusEnum } from '#contracts/enums/on_arrival';

// Faithful port of customer-api's app/Validators/Models/BookingTransactionCreateValidator.ts,
// translated from the legacy @ioc:Adonis/Core/Validator schema builder to VineJS
// (reward-service's AdonisJS 6 validator library) — same fields, same ranges.
export const bookingTransactionCreateValidator = vine.create(
  vine.object({
    customerId: vine.number(),
    transactionId: vine.number().optional(),
    rewardsTransactionId: vine.number().optional(),
    onArrivalOrderId: vine.string().trim().maxLength(100).optional(),
    onArrivalTransactionId: vine.string().trim().maxLength(100).optional(),
    utr: vine.string().trim().maxLength(100).optional(),
    rrn: vine.string().trim().maxLength(100).optional(),
    dateOfTravel: vine.string().optional(),
    bookingReference: vine.string().trim().maxLength(100).optional(),
    baseAmount: vine.number().min(0).max(10000000),
    convenienceFee: vine.number().min(0).max(100000).optional(),
    discountAmount: vine.number().min(0).max(10000000).optional(),
    baseFare: vine.number().min(0).max(10000000).optional(),
    taxAmount: vine.number().min(0).max(10000000).optional(),
    coinsRedeemed: vine.number().min(0).max(1000000).optional(),
    coinsRefunded: vine.number().min(0).max(1000000).optional(),
    amountRefunded: vine.number().min(0).max(10000000).optional(),
    coinsRedeemedValue: vine.number().min(0).max(10000000).optional(),
    finalAmount: vine.number().min(0).max(10000000),
    effectiveAmount: vine.number().min(0).max(10000000).optional(),
    coinsEarnedStatus: vine.enum(Object.values(CoinsEarnedStatusEnum)).optional(),
    coinsEarned: vine.number().min(0).max(1000000).optional(),
    fulfillmentDate: vine.string().optional(),
    coinsCreditedAt: vine.string().optional(),
    transactionStatus: vine.enum(Object.values(BookingTransactionStatusEnum)),
    bookingStatus: vine.enum(Object.values(BookingStatusEnum)).optional(),
    flightDetails: vine.any().optional(),
    meta: vine.any().optional(),
    isSbmCoinUsageSynced: vine.boolean().optional(),
  }),
);
