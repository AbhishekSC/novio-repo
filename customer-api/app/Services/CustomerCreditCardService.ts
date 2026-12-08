import _ from 'lodash';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import { CustomerCreditCardScreenEnum, CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';
import { SuccessType } from 'Contracts/types/Core';
import Customer from 'App/Models/Customer';
import CreditCardVariant from 'App/Models/CreditCardVariant';
import { LenderEnum } from 'Contracts/enums/Lender';
import Lender from 'App/Models/Lender';
import { CustomerCreditCardResponseType } from 'Contracts/types/CustomerCreditCard';
import CredilioApiService from 'App/Libraries/CredilioApi';
import CustomerBureauService from './CustomerBureauService';
import { DateTime } from 'luxon';
import CreditCardNetwork from 'App/Models/CreditCardNetwork';
import Utils from 'App/Utils/Utils';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { ModelPaginatorContract } from '@ioc:Adonis/Lucid/Orm';
import NotFoundException from 'App/Exceptions/NotFoundException';
import { defaultCreditCardVariantImage, defaultLenderBackgroundImage } from 'Contracts/constants/creditCard';
import MtuzoService from 'App/Libraries/Mtuzo/index';
import Event from '@ioc:Adonis/Core/Event';
import DealsService from 'App/Services/DealsService';
import Mobile from 'App/Models/Mobile';

class CustomerCreditCardService {
  public async getAllCreditCards(customer: Customer): Promise<CustomerCreditCardResponseType[]> {
    await this.fetchAllBureauAndCredilioProCards(customer);
    return this.getCreditCards(customer.id);
  }

  public async getCreditCards(customerId: number): Promise<CustomerCreditCardResponseType[]> {
    const customerCreditCards = await CustomerCreditCard.query()
      .where({ customerId, isDeleted: false })
      .preload('lender')
      .preload('creditCardVariant')
      .preload('creditCardNetwork')
      .orderBy('isVerified', 'desc')
      .orderBy('createdAt', 'desc')
      .orderByRaw("meta ->> 'dateOpened' desc");

    return customerCreditCards.length
      ? _.map(customerCreditCards, (customerCreditCard) => ({
          lenderId: customerCreditCard.lenderId,
          lenderName: customerCreditCard.lender.name,
          lenderLogo: customerCreditCard.lender.icon,
          lenderBackgroundImage: customerCreditCard.lender?.backgroundImage ?? defaultLenderBackgroundImage,
          customerCreditCardId: customerCreditCard.id,
          creditCardVariantId: customerCreditCard.creditCardVariantId ?? null,
          creditCardVariantName: customerCreditCard.creditCardVariant?.name ?? null,
          creditCardVariantSavings: customerCreditCard.creditCardVariant?.savings ?? null,
          creditCardNetworkId: customerCreditCard.creditCardNetwork?.id ?? null,
          creditCardNetworkName: customerCreditCard.creditCardNetwork?.name ?? null,
          creditCardNetworkImage: customerCreditCard.creditCardNetwork?.image ?? null,
          isVerified: customerCreditCard.isVerified,
          action: {
            screen: this.getScreenForCustomerCreditCard(customerCreditCard),
            disableBackOnCardVariantSelection: true,
          },
        }))
      : [];
  }

  public getVerifiedNonVerifiedCount(creditCards: CustomerCreditCardResponseType[]): {
    verifiedCardsCount: number;
    notVerifiedCardsCount: number;
  } {
    let verifiedCardsCount = 0;
    let notVerifiedCardsCount = 0;

    if (creditCards.length) {
      for (const card of creditCards) {
        if (card.isVerified) {
          verifiedCardsCount++;
        } else {
          notVerifiedCardsCount++;
        }
      }
    }

    return { verifiedCardsCount, notVerifiedCardsCount };
  }

  public async getCustomerCreditCardList(
    customerId: number,
    page: number,
    limit = 5,
  ): Promise<ModelPaginatorContract<CustomerCreditCard>> {
    const customer = await Customer.find(customerId);

    if (!customer) {
      throw new NotFoundException('Customer Not found');
    }

    await this.fetchAllBureauAndCredilioProCards(customer);

    return CustomerCreditCard.query()
      .select('createdAt', 'isVerified', 'lenderId', 'creditCardVariantId', 'creditCardNetworkId', 'meta')
      .where({ customerId: customer.id, isDeleted: false })
      .preload('lender')
      .preload('creditCardVariant')
      .preload('creditCardNetwork')
      .orderBy([
        { column: CustomerCreditCard.queryColumn('isVerified'), order: 'desc' },
        { column: CustomerCreditCard.queryColumn('updatedAt'), order: 'desc' },
      ])
      .paginate(page, limit);
  }

  public async fetchAllCreditCards(customer: Customer): Promise<CustomerCreditCardResponseType[]> {
    const customerCreditCards = await this.fetchAllBureauAndCredilioProCards(customer);

    const data: CustomerCreditCardResponseType[] = [];

    for (const customerCreditCard of customerCreditCards) {
      await customerCreditCard.load('lender');
      if (customerCreditCard.creditCardVariantId) {
        await customerCreditCard.load('creditCardVariant');
      }

      const cardDetail = {
        lenderId: customerCreditCard.lenderId,
        lenderName: customerCreditCard.lender.name,
        lenderLogo: customerCreditCard.lender.logo,
        customerCreditCardId: customerCreditCard.id,
        creditCardVariantId: customerCreditCard?.creditCardVariantId ?? null,
        creditCardVariantName: customerCreditCard?.creditCardVariant?.name ?? null,
        creditCardVariantSavings: customerCreditCard?.creditCardVariant?.savings ?? null,
        lenderBackgroundImage: customerCreditCard.lender?.backgroundImage ?? defaultLenderBackgroundImage,
        isVerified: customerCreditCard.isVerified,
        action: {
          screen: this.getScreenForCustomerCreditCard(customerCreditCard),
          disableBackOnCardVariantSelection: true,
        },
      };

      data.push(cardDetail);
    }

    await CustomerTimeline.validateCreate({
      customerId: customer.id,
      status: TimelineStatusEnum.CREDIT_CARDS_FETCHED,
    });
    return data;
  }

  public async addNewCreditCard(
    customer: Customer,
    { lenderId }: { lenderId: LenderEnum },
  ): Promise<SuccessType & { data: Partial<CustomerCreditCardResponseType> }> {
    const lender = await Lender.find(lenderId);
    if (!lender || !lender.isActive) {
      throw new UnProcessableException('Cannot continue, Lender is not valid');
    }

    // preventing to add same lenderID
    const existingPendingCard = await CustomerCreditCard.query()
      .where(CustomerCreditCard.queryColumn('customerId'), customer.id)
      .andWhere(CustomerCreditCard.queryColumn('lenderId'), lenderId)
      .andWhere(CustomerCreditCard.queryColumn('isVerified'), false)
      .andWhere(CustomerCreditCard.queryColumn('isDeleted'), false)
      .whereNull(CustomerCreditCard.queryColumn('creditCardVariantId'))
      .orderBy(CustomerCreditCard.queryColumn('createdAt'), 'desc')
      .first();

    if (existingPendingCard) {
      return {
        success: true,
        data: {
          customerCreditCardId: existingPendingCard.id,
          lenderId: existingPendingCard.lenderId,
          action: {
            screen: CustomerCreditCardScreenEnum.SELECT_CARD_VARIANT_SCREEN,
            disableBackOnCardVariantSelection: false,
          },
        },
      };
    }

    const newCard = await CustomerCreditCard.validateCreate({
      customerId: customer.id,
      lenderId: lender.id,
      isVerified: false,
      isDeleted: false,
      meta: { source: CustomerCreditCardSourceEnum.NOVIO },
    });

    await CustomerTimeline.validateCreate({
      customerId: customer.id,
      status: TimelineStatusEnum.CREDIT_CARD_ADDED,
      customerCreditCardId: newCard.id,
      meta: {
        lenderId: lender.id,
        isVerified: false,
        source: CustomerCreditCardSourceEnum.NOVIO,
      },
    });

    return {
      success: true,
      data: {
        customerCreditCardId: newCard.id,
        lenderId: newCard.lenderId,
        action: {
          screen: CustomerCreditCardScreenEnum.SELECT_CARD_VARIANT_SCREEN,
          disableBackOnCardVariantSelection: false,
        },
      },
    };
  }

  public async updateCreditCard(
    customer: Customer,
    {
      id,
      creditCardVariantId,
      creditCardNetworkId,
      latitude,
      longitude,
    }: {
      id: number;
      creditCardVariantId?: string;
      creditCardNetworkId?: string;
      latitude: string;
      longitude: string;
    },
  ): Promise<SuccessType & { data: Partial<CustomerCreditCardResponseType> }> {
    const customerCreditCard = await CustomerCreditCard.find(id);

    if (!customerCreditCard || customerCreditCard.isDeleted) {
      throw new UnProcessableException('Cannot continue, Credit Card not found');
    }

    if (customerCreditCard?.isVerified) {
      return this.verifiedCardDetails(customerCreditCard);
    }

    if (!creditCardVariantId && !creditCardNetworkId) {
      throw new UnProcessableException('Invalid request, Please select Card Variant or Network');
    }

    if (creditCardVariantId) {
      await this.updateCreditCardVariant(customerCreditCard, creditCardVariantId);

      return {
        success: true,
        data: {
          customerCreditCardId: customerCreditCard.id,
          lenderId: customerCreditCard.lenderId,
          creditCardVariantId: creditCardVariantId,
          action: {
            screen: CustomerCreditCardScreenEnum.SELECT_CARD_NETWORK_SCREEN,
            disableBackOnCardVariantSelection: false,
          },
        },
      };
    }

    if (!creditCardNetworkId) {
      throw new UnProcessableException('Please select Card Network');
    }

    const existingCard = await CustomerCreditCard.query()
      .where('customerId', customer.id)
      .andWhere('creditCardVariantId', customerCreditCard.creditCardVariantId)
      .andWhere('lenderId', customerCreditCard.lenderId)
      .andWhere('creditCardNetworkId', creditCardNetworkId)
      .andWhere('isDeleted', false);

    if (existingCard && !Utils.isEmptyObject(existingCard)) {
      throw new UnProcessableException('This card seems to be added already. Please select correct details.');
    }

    await CustomerCreditCard.validateUpdate(customerCreditCard.id, {
      isVerified: true,
      creditCardNetworkId,
    });

    await customerCreditCard.refresh();

    await CustomerTimeline.validateCreate({
      customerId: customerCreditCard.customerId,
      status: TimelineStatusEnum.CREDIT_CARD_NETWORK_UPDATED,
      customerCreditCardId: customerCreditCard.id,
      meta: { creditCardNetworkId },
    });

    await customer.load('mobile');

    const { totalCards, isRecommendation } = await DealsService.getCardDataFromVariants(customer.mobile, [
      { creditCardVariantId: customerCreditCard.creditCardVariantId, creditCardNetworkId },
    ]);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    let canViewCardOffers = false;
    let cardId = '';
    if (!isRecommendation && totalCards.length > 0) {
      const customerId = customerCreditCard.customerId;
      const latestOffers = await MtuzoService.getLatestOnlineDeals({
        customerId,
        cardCodesToFetchOffers,
      });

      cardId = totalCards[0].id;
      canViewCardOffers = latestOffers?.cardDeals[0]?.offerCount ? true : false;
    }

    Event.emit('cache:mtuzo-deals', { latitude, longitude, customerId: customerCreditCard.customerId });
    return this.verifiedCardDetails(customerCreditCard, canViewCardOffers, cardId);
  }

  private async updateCreditCardVariant(
    customerCreditCard: CustomerCreditCard,
    creditCardVariantId: string,
  ): Promise<void> {
    const creditCardVariant = await CreditCardVariant.find(creditCardVariantId);

    if (
      !creditCardVariant ||
      !creditCardVariant.isActive ||
      creditCardVariant.lenderId !== customerCreditCard.lenderId
    ) {
      throw new UnProcessableException('Cannot continue, Credit Card Variant Id is not valid');
    }

    const existingCard = await CustomerCreditCard.query()
      .where(CustomerCreditCard.queryColumn('customerId'), customerCreditCard.customerId)
      .andWhere(CustomerCreditCard.queryColumn('creditCardVariantId'), creditCardVariantId)
      .andWhere(CustomerCreditCard.queryColumn('isVerified'), false)
      .andWhere(CustomerCreditCard.queryColumn('isDeleted'), false)
      .first();

    if (existingCard) {
      await CustomerCreditCard.validateUpdate(existingCard.id, {
        isDeleted: true,
        meta: { ...existingCard.meta, deletedAt: DateTime.local() },
      });
    }

    await CustomerCreditCard.validateUpdate(customerCreditCard.id, {
      creditCardVariantId,
    });

    await CustomerTimeline.validateCreate({
      customerId: customerCreditCard.customerId,
      status: TimelineStatusEnum.CREDIT_CARD_VARIANT_UPDATED,
      customerCreditCardId: customerCreditCard.id,
      meta: {
        creditCardVariantId,
      },
    });
  }

  private async verifiedCardDetails(
    customerCreditCard: CustomerCreditCard,
    canViewCardOffers = false,
    cardId?: string,
  ): Promise<SuccessType & { data: Partial<CustomerCreditCardResponseType> }> {
    await customerCreditCard.load('lender');
    const [creditCardVariant, creditCardNetwork] = await Promise.all([
      CreditCardVariant.find(customerCreditCard.creditCardVariantId),
      CreditCardNetwork.find(customerCreditCard.creditCardNetworkId),
    ]);

    return {
      success: true,
      data: {
        lenderId: customerCreditCard.lenderId,
        lenderLogo: customerCreditCard.lender.logo,
        creditCardVariantName: creditCardVariant?.name,
        creditCardVariantImage: creditCardVariant?.image ?? defaultCreditCardVariantImage,
        creditCardNetworkName: creditCardNetwork?.name,
        creditCardNetworkImage: creditCardNetwork?.image ?? defaultCreditCardVariantImage,
        isVerified: customerCreditCard.isVerified,
        action: { screen: CustomerCreditCardScreenEnum.CARD_VERIFIED_CONGRATULATIONS_SCREEN },
        canViewCardOffers,
        cardId,
      },
    };
  }

  public async removeCreditCard({ id }: { id: number }): Promise<SuccessType> {
    const customerCreditCard = await CustomerCreditCard.find(id);

    if (!customerCreditCard || customerCreditCard.isDeleted) {
      throw new UnProcessableException('Cannot continue, Credit Card not found');
    }
    const meta = Object.assign({}, customerCreditCard.meta, { deletedAt: DateTime.local() });
    await CustomerCreditCard.validateUpdate(customerCreditCard.id, {
      isDeleted: true,
      meta: meta,
    });

    await CustomerTimeline.validateCreate({
      customerId: customerCreditCard.customerId,
      status: TimelineStatusEnum.CREDIT_CARD_REMOVED,
      customerCreditCardId: id,
    });

    return { success: true };
  }

  public getScreenForCustomerCreditCard(card: CustomerCreditCard): CustomerCreditCardScreenEnum | null {
    if (card.isDeleted) {
      return null;
    } else if (card.isVerified) {
      return CustomerCreditCardScreenEnum.CARD_VERIFIED_CONGRATULATIONS_SCREEN;
    } else if (card.lenderId && card.creditCardVariantId && !card.creditCardNetworkId) {
      return CustomerCreditCardScreenEnum.SELECT_CARD_NETWORK_SCREEN;
    } else if (card.lenderId && !card.creditCardVariantId) {
      return CustomerCreditCardScreenEnum.SELECT_CARD_VARIANT_SCREEN;
    }

    return null;
  }

  private async fetchAllBureauAndCredilioProCards(customer: Customer): Promise<CustomerCreditCard[]> {
    const credilioAndBureauCards: CustomerCreditCard[] = [];

    const credilioCards = await this.fetchAndStoreCredilioProCreditCards(customer);

    for (const credilioCard of credilioCards) {
      credilioAndBureauCards.push(credilioCard.card);
    }
    return this.fetchAndStoreBureauCreditCard(customer, credilioCards, credilioAndBureauCards);
  }

  private async fetchAndStoreBureauCreditCard(
    customer: Customer,
    credilioCards: { card: CustomerCreditCard; credilioCardIssuedDate: string }[],
    credilioAndBureauCards: CustomerCreditCard[],
  ): Promise<CustomerCreditCard[]> {
    const bureauCards = await CustomerBureauService.fetchBureauCreditCards(customer);
    if (!bureauCards.length) {
      return credilioAndBureauCards;
    }

    const bureauAccountNumber = _.chain(bureauCards).map('accountNumber').uniq().join("','").value() ?? '';

    const existingBureauCreditCards = await CustomerCreditCard.query()
      .where({ customerId: customer.id })
      .whereRaw(`meta->>'accountNumber' IN ('${bureauAccountNumber}')`);

    const existingBureauAccountNumber = _.map(existingBureauCreditCards, 'meta.accountNumber');

    for (const bureauCard of bureauCards) {
      const checkBureauCardExist = existingBureauAccountNumber.includes(bureauCard?.accountNumber);
      if (checkBureauCardExist) {
        const existingBureauCreditCard = existingBureauCreditCards.find((existingBureauCreditCard) => {
          return existingBureauCreditCard.meta?.accountNumber === bureauCard.accountNumber;
        });

        const deletedAt = existingBureauCreditCard?.meta?.deletedAt;
        if (deletedAt) {
          const { months } = DateTime.now().diff(DateTime.fromISO(deletedAt.toString()), 'months');
          if (months && months < 6) {
            continue;
          }
        }
      }

      if (credilioCards.length) {
        const bureauAndCredilioCard = _.find(
          credilioCards,
          (credilioCard) => credilioCard.card.lenderId === bureauCard.lenderId,
        );

        if (bureauAndCredilioCard) {
          const { days } = DateTime.fromFormat(bureauCard.dateOpened, 'yyyy-MM-dd').diff(
            DateTime.fromISO(bureauAndCredilioCard.credilioCardIssuedDate),
          );
          if (days && Math.abs(days) < 30) {
            continue;
          }
        }
      }

      const storedCard = await CustomerCreditCard.validateCreate({
        customerId: customer.id,
        lenderId: bureauCard.lenderId,
        isVerified: false,
        isDeleted: false,
        meta: {
          source: CustomerCreditCardSourceEnum.BUREAU_REPORT,
          dateOpened: bureauCard.dateOpened,
          accountNumber: bureauCard.accountNumber,
        },
      });
      credilioAndBureauCards.push(storedCard);
    }

    return credilioAndBureauCards;
  }

  private async fetchAndStoreCredilioProCreditCards(
    customer: Customer,
  ): Promise<{ card: CustomerCreditCard; credilioCardIssuedDate: string }[]> {
    const newStoredCredilioCards: { card: CustomerCreditCard; credilioCardIssuedDate: string }[] = [];
    const mobileCustomer = (await Mobile.findOneBy({ customerId: customer.id })) as Mobile;

    const credilioProCardsResponse = await CredilioApiService.fetchCustomerCreditCards(customer.id, {
      pan: customer.pan,
      mobile: mobileCustomer?.mobile,
    });

    if (!credilioProCardsResponse.success || !credilioProCardsResponse.data?.length) {
      return newStoredCredilioCards;
    }

    const existingCardsFromCredilio = await CustomerCreditCard.query()
      .where(CustomerCreditCard.queryColumn('customerId'), customer.id)
      .andWhereRaw(`meta->>'source' = '${CustomerCreditCardSourceEnum.CREDILIO_PRO}'`);
    for (const credilioCard of credilioProCardsResponse.data) {
      const creditCardVariant = await CreditCardVariant.find(credilioCard.creditCardMasterId);
      if (
        (!existingCardsFromCredilio.length ||
          !_.find(
            existingCardsFromCredilio,
            (existingCard) =>
              existingCard.lenderId === credilioCard.lenderId &&
              existingCard.creditCardVariantId === credilioCard.creditCardMasterId,
          )) &&
        creditCardVariant
      ) {
        const storedCard = await CustomerCreditCard.validateCreate({
          customerId: customer.id,
          lenderId: credilioCard.lenderId,
          creditCardVariantId: credilioCard.creditCardMasterId,
          isVerified: false,
          isDeleted: false,
          meta: { source: CustomerCreditCardSourceEnum.CREDILIO_PRO },
        });

        newStoredCredilioCards.push({
          card: storedCard,
          credilioCardIssuedDate: credilioCard.cardIssuedDate,
        });
      } else {
        const existingCredilioProCard = existingCardsFromCredilio.find(
          (card) =>
            card.lenderId === credilioCard.lenderId && card.creditCardVariantId === credilioCard.creditCardMasterId,
        );
        if (existingCredilioProCard?.isDeleted) {
          const deleteOn = existingCredilioProCard.meta.deletedAt;

          if (typeof deleteOn === 'string') {
            const deletedDate = DateTime.fromISO(deleteOn, { zone: 'utc' });
            const daysDifference = DateTime.utc().diff(deletedDate, 'days').as('days');

            if (daysDifference > 180) {
              const storedCard = await CustomerCreditCard.validateCreate({
                customerId: customer.id,
                lenderId: credilioCard.lenderId,
                creditCardVariantId: credilioCard.creditCardMasterId,
                isVerified: false,
                isDeleted: false,
                meta: { source: CustomerCreditCardSourceEnum.CREDILIO_PRO },
              });

              newStoredCredilioCards.push({
                card: storedCard,
                credilioCardIssuedDate: credilioCard.cardIssuedDate,
              });
            }
          }
        }
      }
    }

    return newStoredCredilioCards;
  }
}

export default new CustomerCreditCardService();
