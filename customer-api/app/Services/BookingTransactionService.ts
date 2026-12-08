import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Mobile from 'App/Models/Mobile';
import { BookingStatusEnum, BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import { OnArrivalFlightDataType } from 'Contracts/types/OnArrival';
import ComponentData from 'App/Models/ComponentData';
import { ComponentDataIdEnum, BookingTransactionStatusScreenType } from 'Contracts/enums/ScreenView';
import RewardServiceReadClient from './RewardServiceReadClient';

// Discount campaign display mappings
const DISCOUNT_CAMPAIGN_DISPLAY = {
  STANDARD: {
    displayText: '5% Welcome discount',
    percentage: 5,
  },
  REGULAR: {
    displayText: '2% Flat discount',
    percentage: 2,
  },
} as const;

const getNumericValue = (primaryValue: unknown, fallbackValue?: unknown): number => {
  const resolvedValue = primaryValue ?? fallbackValue;

  if (typeof resolvedValue === 'number') {
    return Number.isFinite(resolvedValue) ? resolvedValue : 0;
  }

  if (typeof resolvedValue === 'string') {
    const parsedValue = Number(resolvedValue);
    return Number.isFinite(parsedValue) ? parsedValue : 0;
  }

  return 0;
};

export type BookingTransactionStatusScreenStep = BookingTransactionStatusScreenType['steps'][number];
export type BookingTransactionStatusScreenButton = BookingTransactionStatusScreenType['primaryButton'];
export type { BookingTransactionStatusScreenType };

export type PurchasedBookingDetailsType = {
  onArrivalOrderId: string;
  onArrivalTransactionId: string;
  utr: string;
  bookingReference: string;
  bookingStatus: BookingStatusEnum;
  transactionStatus: BookingTransactionStatusEnum;
  statusIcon?: string;
  statusScreen?: BookingTransactionStatusScreenType;
  baseAmount: number;
  convenienceFee: number;
  discountAmount: number;
  finalAmount: number;
  effectiveAmount: number;
  coinsRedeemed: number;
  coinsRedeemedValue: number;
  flightDetails?: OnArrivalFlightDataType;
  dateOfTravel?: string;
  eticketDownloadLink?: string;
  invoiceDownloadLink?: string;
  ticketCost: number;
  baseFare?: number;
  taxAndCharges: number;
  coinsRedeemedDisplayText?: string;
  discountDisplayText?: string;
  discountType?: string;
  totalDiscountPercentage?: number;
  termsAndConditions: string[];
};

class BookingTransactionService {
  private getStatusIconComponentId(transactionStatus: BookingTransactionStatusEnum): ComponentDataIdEnum {
    const statusIconMap: Record<BookingTransactionStatusEnum, ComponentDataIdEnum> = {
      [BookingTransactionStatusEnum.INITIATED]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_INITIATED,
      [BookingTransactionStatusEnum.PAYMENT_SUCCESS]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_PAYMENT_SUCCESS,
      [BookingTransactionStatusEnum.SUCCESS]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_SUCCESS,
      [BookingTransactionStatusEnum.FAILED]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_FAILED,
      [BookingTransactionStatusEnum.REFUND_INITIATED]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_REFUND_INITIATED,
      [BookingTransactionStatusEnum.REFUNDED]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_REFUNDED,
      [BookingTransactionStatusEnum.CANCELLED]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_CANCELLED,
      [BookingTransactionStatusEnum.IN_PROGRESS]: ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_IN_PROGRESS,
    };

    return statusIconMap[transactionStatus] || ComponentDataIdEnum.BOOKING_TRANSACTION_ICON_INITIATED;
  }

  public async getStatusIconForTransaction(
    transactionStatus: BookingTransactionStatusEnum,
  ): Promise<string | undefined> {
    const componentId = this.getStatusIconComponentId(transactionStatus);
    const componentData = await ComponentData.find(componentId);
    return componentData?.values?.icon as string | undefined;
  }

  public async getStatusScreenForTransaction(
    transactionStatus: BookingTransactionStatusEnum,
  ): Promise<BookingTransactionStatusScreenType | undefined> {
    const componentId = this.getStatusScreenComponentId(transactionStatus);
    if (!componentId) {
      return undefined;
    }
    const componentData = await ComponentData.find(componentId);
    return componentData?.values as BookingTransactionStatusScreenType | undefined;
  }

  /**
   * Get status screen component ID based on transaction status.
   * Only 4 screens exist — statuses are mapped to the closest matching screen:
   * IN_PROGRESS/INITIATED/PAYMENT_SUCCESS → IN_PROGRESS screen
   * SUCCESS/CANCELLED → null (no status screen needed for terminal success states)
   * FAILED → FAILED screen
   * REFUND_INITIATED → REFUND_INITIATED screen
   * REFUNDED → REFUNDED screen
   */
  private getStatusScreenComponentId(transactionStatus: BookingTransactionStatusEnum): ComponentDataIdEnum | null {
    const statusScreenMap: Record<BookingTransactionStatusEnum, ComponentDataIdEnum | null> = {
      [BookingTransactionStatusEnum.INITIATED]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_IN_PROGRESS,
      [BookingTransactionStatusEnum.IN_PROGRESS]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_IN_PROGRESS,
      [BookingTransactionStatusEnum.PAYMENT_SUCCESS]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_IN_PROGRESS,
      [BookingTransactionStatusEnum.SUCCESS]: null,
      [BookingTransactionStatusEnum.FAILED]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_FAILED,
      [BookingTransactionStatusEnum.REFUND_INITIATED]:
        ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_REFUND_INITIATED,
      [BookingTransactionStatusEnum.REFUNDED]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_REFUNDED,
      [BookingTransactionStatusEnum.CANCELLED]: ComponentDataIdEnum.BOOKING_TRANSACTION_STATUS_SCREEN_REFUND_INITIATED,
    };
    return statusScreenMap[transactionStatus] ?? null;
  }

  private async getStatusScreen(
    transactionStatus: BookingTransactionStatusEnum,
  ): Promise<BookingTransactionStatusScreenType | undefined> {
    return this.getStatusScreenForTransaction(transactionStatus);
  }

  public async getPurchasedBookingDetails(
    user: Mobile,
    bookingTransactionId: number,
  ): Promise<PurchasedBookingDetailsType> {
    // BookingTransaction now lives in reward-service — bridge instead of the
    // local query that silently found nothing for any post-migration
    // booking (customer-facing purchased-booking-details screen).
    const bookingTransaction = await RewardServiceReadClient.getBookingTransactionById(bookingTransactionId);

    if (!bookingTransaction || bookingTransaction.customerId !== user.customerId) {
      throw new UnProcessableException('No booking found for this transaction');
    }

    // reward-service serializes these as plain strings (same enum values
    // ported from this model originally).
    const bookingStatus = bookingTransaction.bookingStatus as BookingStatusEnum;
    const transactionStatus = bookingTransaction.transactionStatus as BookingTransactionStatusEnum;
    const meta = bookingTransaction.meta ?? {};

    const [statusIcon, statusScreen] = await Promise.all([
      this.getStatusIconForTransaction(transactionStatus),
      this.getStatusScreen(transactionStatus),
    ]);

    // Extract fare breakdown from flight details
    const ticketCost = getNumericValue(bookingTransaction.flightDetails?.orderAmount?.totalAmount);
    const baseFare = getNumericValue(
      bookingTransaction.baseFare,
      bookingTransaction.flightDetails?.orderAmount?.baseAmount,
    );
    const taxAndCharges = getNumericValue(
      bookingTransaction.taxAmount,
      bookingTransaction.flightDetails?.orderAmount?.taxAmount,
    );

    // Create coins redeemed display text
    let coinsRedeemedDisplayText: string | undefined;
    if (bookingTransaction?.coinsRedeemed > 0) {
      coinsRedeemedDisplayText = `Redeeming ${Number(bookingTransaction.coinsRedeemed)} novio coins`;
    }

    // Extract discount campaign details from selectedCampaigns in meta
    const selectedCampaigns = meta.selectedCampaigns;
    let discountDisplayText: string | undefined;
    let discountType: string | undefined;
    let totalDiscountPercentage: number | undefined;

    if (selectedCampaigns?.discountCampaign) {
      const discountCampaign = selectedCampaigns.discountCampaign;
      discountType = discountCampaign.type;

      // Get discount details from simple mapping
      if (discountCampaign.offerType && discountCampaign.offerType in DISCOUNT_CAMPAIGN_DISPLAY) {
        const discountConfig =
          DISCOUNT_CAMPAIGN_DISPLAY[discountCampaign.offerType as keyof typeof DISCOUNT_CAMPAIGN_DISPLAY];
        discountDisplayText = discountConfig.displayText;
        totalDiscountPercentage = discountConfig.percentage;
      } else if (discountCampaign.discountedAmount !== undefined && bookingTransaction.baseAmount > 0) {
        // Fallback: Calculate percentage from actual discount amount
        totalDiscountPercentage = (discountCampaign.discountedAmount / bookingTransaction.baseAmount) * 100;
        discountDisplayText =
          discountCampaign.offerType === 'STANDARD'
            ? `${Math.round(totalDiscountPercentage)}% Welcome discount`
            : `${Math.round(totalDiscountPercentage)}% Flat discount`;
      }
    }

    const termsAndConditions = [
      'Note: Except for medical devices, electronic devices which are larger than a cell phone/smart phone cannot be carried in the cabin of the aircraft.',
      'Note: Only cell phones of dimension Length: 16cm x Width: 9.3cm x Depth: 1.5cm are allowed in the cabin baggage.',
      'Please carry all other electronic equipment inside check-in baggage.',
      'Use your Trip ID for all communication with Credilio about this booking',
      'Please reach the airport 3 hours before the departure time. Check-in counters at the airport close 60 minutes before departure.',
      `Your carry-on baggage shouldn't weigh more than 7kgs.`,
      'Carry photo identification, you will need it as proof of identity while checking-in',
      'Please note as per government regulations, it is mandated to obtain an E-pass to travel to some states in India.',
      'Failure to produce the E-pass at the boarding gate may lead to denial of boarding.',
      'For hassle free processing, cancel/amend your tickets with Credilio instead of doing so directly with Airline.',
      'In case you cancel your ticket directly with the airline, you need to submit a cancellation request on the Credilio app in order to get a refund.',
    ];

    return {
      onArrivalOrderId: bookingTransaction.onArrivalOrderId ?? '',
      onArrivalTransactionId: bookingTransaction.onArrivalTransactionId,
      utr: bookingTransaction.utr,
      bookingReference: bookingTransaction.bookingReference ?? '',
      bookingStatus,
      transactionStatus,
      statusIcon,
      statusScreen,
      baseAmount: bookingTransaction.baseAmount,
      convenienceFee: bookingTransaction.convenienceFee,
      discountAmount: bookingTransaction.discountAmount,
      effectiveAmount: bookingTransaction.effectiveAmount,
      coinsRedeemed: bookingTransaction.coinsRedeemed,
      coinsRedeemedValue: bookingTransaction.coinsRedeemedValue,
      dateOfTravel: bookingTransaction.dateOfTravel,
      eticketDownloadLink:
        meta.eticketDownloadLink || bookingTransaction.flightDetails?.downloadAttachment?.eticket?.url,
      invoiceDownloadLink: meta.invoiceDownloadLink,
      ticketCost,
      baseFare,
      taxAndCharges,
      finalAmount: bookingTransaction.finalAmount,
      coinsRedeemedDisplayText,
      discountDisplayText,
      discountType,
      totalDiscountPercentage,
      termsAndConditions,
    };
  }
}

export default new BookingTransactionService();
