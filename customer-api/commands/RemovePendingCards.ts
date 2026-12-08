import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import { DateTime } from 'luxon';

export default class RemovePendingCardsCommand extends BaseCommand {
  public static commandName = 'card:remove_pending';

  public static description = 'Remove Pending Cards';

  public static settings = {
    loadApp: true,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    try {
      const dateToCheck = DateTime.now().minus({ hours: 24 }).toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

      const allUnverifiedCards = await CustomerCreditCard.query()
        .where(CustomerCreditCard.queryColumn('isVerified'), false)
        .andWhere(CustomerCreditCard.queryColumn('isDeleted'), false)
        .andWhere(CustomerCreditCard.queryColumn('createdAt'), '<=', dateToCheck)
        .orderBy(CustomerCreditCard.queryColumn('createdAt'), 'desc');

      const allVerifiedCards = await CustomerCreditCard.query()
        .andWhere(CustomerCreditCard.queryColumn('isVerified'), true)
        .andWhere(CustomerCreditCard.queryColumn('isDeleted'), false);

      for (const card of allUnverifiedCards) {
        const verifiedCustomerCard = allVerifiedCards.find(
          (verifiedCard) => verifiedCard.customerId === card.customerId && verifiedCard.lenderId === card.lenderId,
        );

        if (verifiedCustomerCard) {
          await CustomerCreditCard.validateUpdate(card.id, {
            isDeleted: true,
            meta: { ...card.meta, deletedAt: DateTime.local() },
          });
        } else {
          const allCustomerUnverifiedCards = allUnverifiedCards.filter(
            (unverifiedCard) => unverifiedCard.customerId === card.customerId,
          );

          if (allCustomerUnverifiedCards && allCustomerUnverifiedCards.length > 0) {
            const sortedCards = allCustomerUnverifiedCards.sort((a, b) => (a.lenderId > b.lenderId ? 1 : -1));
            for (let i = 0; i < sortedCards.length - 1; i++) {
              const currentCard = sortedCards[i];
              const nextCard = sortedCards[i + 1];

              if (currentCard.lenderId === nextCard.lenderId) {
                if (
                  (!currentCard.creditCardVariantId && !nextCard.creditCardVariantId) ||
                  (currentCard.creditCardVariantId && !nextCard.creditCardVariantId)
                ) {
                  await CustomerCreditCard.validateUpdate(nextCard.id, {
                    isDeleted: true,
                    meta: { ...nextCard.meta, deletedAt: DateTime.local() },
                  });
                }
                if (
                  (!currentCard.creditCardVariantId && nextCard.creditCardVariantId) ||
                  currentCard.creditCardVariantId === nextCard.creditCardVariantId
                ) {
                  await CustomerCreditCard.validateUpdate(currentCard.id, {
                    isDeleted: true,
                    meta: { ...currentCard.meta, deletedAt: DateTime.local() },
                  });
                }
              }
            }
          }
        }
      }
    } catch (error) {
      this.logger.error('Error removing card:', error.toString());
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
