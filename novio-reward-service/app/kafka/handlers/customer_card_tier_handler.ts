import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import { type CardSummaryType } from '#types/customer_card_tier';
import { DateTime } from 'luxon';
import logger from '@adonisjs/core/services/logger';

export type CustomerDetailsKafkaPayloadType = {
  customerId?: number;
  novioCode: string;
  fullName?: string;
  mobile?: number;
  userCategory?: string;
  accountStatus?: string;
  cardIssuedDate?: string;
  cardSummary?: Partial<{
    sbm?: { cardIssued: boolean; creditCardThreshold?: number; cardClosed?: boolean };
    dcb?: {
      cardIssued: boolean;
      creditCardThreshold?: number;
      cardClosed?: boolean;
      entityId?: string;
    };
    yesBank?: { isCardIssued: boolean };
    iob?: { isCardIssued: boolean; fdAmount?: number };
    // Flat format compatibility
    sbmStatus?: string;
    dcbStatus?: string;
    iobStatus?: string;
    yesBankStatus?: string;
    sbmThreshold?: number;
    dcbThreshold?: number;
    iobFdAmount?: number;
  }>;
};

export class CustomerCardTierHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.NOVIO_CUSTOMER_DETAILS;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as CustomerDetailsKafkaPayloadType;
    if (!payload.novioCode && !payload.customerId) {
      return true;
    }

    try {
      let existingRecord: CustomerCardTierCache | null = null;
      if (payload.customerId) {
        existingRecord = await CustomerCardTierCache.query().where('customerId', payload.customerId).first();
      }
      if (!existingRecord && payload.novioCode) {
        existingRecord = await CustomerCardTierCache.query().where('novioCode', payload.novioCode).first();
      }

      const existingSummary: CardSummaryType = existingRecord?.cardSummary ?? {};
      const incomingRaw = payload.cardSummary ?? {};

      // Normalize incoming card summary (supporting both nested and flat structures)
      const resolveCardIssued = (
        incoming: boolean | undefined,
        existing: boolean | undefined,
        cardClosed: boolean | undefined,
      ): boolean => {
        if (incoming === true) {
          return true;
        }
        if (existing && !incoming && !cardClosed) {
          return true;
        }
        return incoming ?? existing ?? false;
      };

      const normalizedSummary: CardSummaryType = {
        sbm: {
          cardIssued: resolveCardIssued(
            incomingRaw.sbm?.cardIssued ??
              (incomingRaw.sbmStatus ? incomingRaw.sbmStatus === 'CARD_ISSUED' : undefined),
            existingSummary.sbm?.cardIssued,
            incomingRaw.sbm?.cardClosed,
          ),
          creditCardThreshold:
            incomingRaw.sbm?.creditCardThreshold ??
            incomingRaw.sbmThreshold ??
            existingSummary.sbm?.creditCardThreshold,
          cardClosed: incomingRaw.sbm?.cardClosed ?? existingSummary.sbm?.cardClosed ?? false,
        },
        dcb: {
          cardIssued: resolveCardIssued(
            incomingRaw.dcb?.cardIssued ??
              (incomingRaw.dcbStatus ? incomingRaw.dcbStatus === 'CARD_ISSUED' : undefined),
            existingSummary.dcb?.cardIssued,
            incomingRaw.dcb?.cardClosed,
          ),
          creditCardThreshold:
            incomingRaw.dcb?.creditCardThreshold ??
            incomingRaw.dcbThreshold ??
            existingSummary.dcb?.creditCardThreshold,
          cardClosed: incomingRaw.dcb?.cardClosed ?? existingSummary.dcb?.cardClosed ?? false,
          entityId: incomingRaw.dcb?.entityId ?? existingSummary.dcb?.entityId,
        },
        yesBank: {
          isCardIssued: resolveCardIssued(
            incomingRaw.yesBank?.isCardIssued ??
              (incomingRaw.yesBankStatus ? incomingRaw.yesBankStatus === 'CARD_ISSUED' : undefined),
            existingSummary.yesBank?.isCardIssued,
            undefined,
          ),
        },
        iob: {
          isCardIssued: resolveCardIssued(
            incomingRaw.iob?.isCardIssued ??
              (incomingRaw.iobStatus ? incomingRaw.iobStatus === 'CARD_ISSUED' : undefined),
            existingSummary.iob?.isCardIssued,
            undefined,
          ),
          fdAmount: incomingRaw.iob?.fdAmount ?? incomingRaw.iobFdAmount ?? existingSummary.iob?.fdAmount,
        },
      };

      const cardIssuedDate = payload.cardIssuedDate
        ? DateTime.fromISO(payload.cardIssuedDate)
        : (existingRecord?.cardIssuedDate ?? null);

      if (existingRecord) {
        existingRecord.cardSummary = normalizedSummary;
        if (payload.customerId && !existingRecord.customerId) {
          existingRecord.customerId = payload.customerId;
        }
        if (payload.novioCode && existingRecord.novioCode !== payload.novioCode) {
          existingRecord.novioCode = payload.novioCode;
        }
        if (payload.userCategory) {
          existingRecord.userCategory = payload.userCategory;
        }
        if (payload.accountStatus) {
          existingRecord.accountStatus = payload.accountStatus;
        }
        if (cardIssuedDate) {
          existingRecord.cardIssuedDate = cardIssuedDate;
        }
        await existingRecord.save();
      } else if (payload.customerId) {
        await CustomerCardTierCache.create({
          customerId: payload.customerId,
          novioCode: payload.novioCode ?? '',
          cardSummary: normalizedSummary,
          cardIssuedDate,
          userCategory: payload.userCategory ?? null,
          accountStatus: payload.accountStatus ?? null,
        });
      }

      return true;
    } catch (error) {
      logger.error({ err: error }, 'Error processing CustomerCardTierHandler event');
      return false;
    }
  }
}
