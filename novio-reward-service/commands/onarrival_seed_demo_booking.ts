/**
 * One-time prep step before a manual Postman demo — creates a real booking
 * already in PAYMENT_SUCCESS state (the state OnArrival sees right after the
 * customer pays) and prints the exact values to paste into Postman.
 *
 * Usage: node ace onarrival:seed-demo-booking
 */
import { BaseCommand } from '@adonisjs/core/ace';

const DEMO_CUSTOMER_ID = 1781599522496469;
const DEMO_CUSTOMER_CODE = 'N977698183';

export default class OnArrivalSeedDemoBooking extends BaseCommand {
  public static commandName = 'onarrival:seed-demo-booking';
  public static description = 'Create a fresh PAYMENT_SUCCESS booking and print Postman variable values';
  public static options = { startApp: true };

  public async run(): Promise<void> {
    const { default: BookingTransaction } = await import('#models/booking_transaction');
    const { BookingTransactionStatusEnum, BookingStatusEnum } = await import('#contracts/enums/on_arrival');

    const uniqueId = Date.now();
    const onArrivalOrderId = `DEMO-ORDER-${uniqueId}`;
    const utr = `DEMO-UTR-${uniqueId}`;

    const booking = await BookingTransaction.create({
      customerId: DEMO_CUSTOMER_ID,
      onArrivalOrderId,
      utr,
      baseAmount: 5000,
      finalAmount: 5000,
      effectiveAmount: 5000,
      coinsRedeemed: 0,
      transactionStatus: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
      bookingStatus: BookingStatusEnum.PAYMENT_SUCCESS,
    });

    console.log('\n✅ Demo booking created — paste these into your Postman environment:\n');
    console.log(`  bookingId        = ${booking.id}`);
    console.log(`  customerId       = ${DEMO_CUSTOMER_ID}`);
    console.log(`  customerCode     = ${DEMO_CUSTOMER_CODE}`);
    console.log(`  onArrivalOrderId = ${onArrivalOrderId}`);
    console.log(`  utr              = ${utr}`);
    console.log(`  bookingRef       = OA-BOOK-${uniqueId}`);
    console.log('\nCurrent state: transactionStatus=PAYMENT_SUCCESS  bookingStatus=PAYMENT_SUCCESS');
    console.log('(exactly the state OnArrival sees right after the customer finishes paying)\n');
  }
}
