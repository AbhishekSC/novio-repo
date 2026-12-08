import Event from '@ioc:Adonis/Core/Event';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Mobile from 'App/Models/Mobile';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';
import { CountType } from 'Contracts/types/Core';
import { OfferRedemptionDetailsResponseType, WelcomeOfferResponseType } from 'Contracts/types/WelcomeOffer';
import { DateTime } from 'luxon';
import CustomerService from './CustomerService';
import EmailQueue from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';

class SbmCustomerWelcomeOfferService {
  public async storeSelectedWelcomeOffers(
    authUser: Mobile,
    selectedOffer: WelcomeOfferOptionsEnum,
  ): Promise<WelcomeOfferResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const [sbmCustomerDetail, dcbCustomerDetail, iobCustomerDetail, yesBankCustomerDetail] = await Promise.all([
      SbmCustomerDetail.findOneBy({ customerId: customer.id }),
      DcbCustomerDetail.findOneBy({ customerId: customer.id }),
      IobCustomerDetailsNovio.findOneBy({ customerId: customer.id }),
      YesBankCustomerDetail.findOneBy({
        customerId: customer.id,
        creditCardVariant: SecuredCreditCardVariantEnum.YES_NOVIO_DUAL,
      }),
    ]);

    if (!sbmCustomerDetail && !dcbCustomerDetail && !iobCustomerDetail && !yesBankCustomerDetail) {
      throw new UnProcessableException("You haven't applied for the SBM novio Card or DCB novio Card yet.");
    }

    if (
      !sbmCustomerDetail?.cardIssued &&
      !dcbCustomerDetail?.cardIssued &&
      !iobCustomerDetail?.cardIssued &&
      !yesBankCustomerDetail?.isCardIssued
    ) {
      throw new UnProcessableException("Card not issued yet. Welcome offer can't be availed now.");
    }

    const selectedSbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.findOneBy({ customerId: customer.id });
    if (selectedSbmCustomerWelcomeOffer) {
      throw new UnProcessableException("You've already selected the welcome offer.");
    }

    const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.query()
      .where({ isAssigned: false, offer: selectedOffer })
      .orderBy('createdAt', 'asc')
      .first();

    if (!sbmCustomerWelcomeOffer) {
      throw new UnProcessableException('Something went wrong. Please try again later.');
    }

    const [updatedRecord] = await SbmCustomerWelcomeOffer.query()
      .update({
        isAssigned: true,
        offerSelectedDate: DateTime.local(),
        customerId: customer.id,
      })
      .where({ id: sbmCustomerWelcomeOffer.id })
      .andWhereNull('customerId');

    if (!updatedRecord) {
      throw new UnProcessableException('Something went wrong! Please try again.');
    }

    const [{ count }] = await SbmCustomerWelcomeOffer.query()
      .pojo<CountType>()
      .count('*')
      .where({ offer: selectedOffer, isAssigned: false });

    if ([500, 100, 50, 20, 10, 5, 0].includes(count)) {
      await EmailQueue.sendInstant({
        template: EmailTemplateEnum.SBM_WELCOME_OFFER_ALERT,
        email: [
          'diptanu.ghosh@credilio.in',
          'vipin.joshi@credilio.in',
          'priyanka.maurya@credilio.in',
          'kartik.shanker@credilio.in',
          'amrita.jagtap@credilio.in',
          'abhishek.daware@credilio.in',
          'pawan.pandey@credilio.in',
          'shraddha.makwana@credilio.in',
          'aman.mittal@credilio.in',
        ],
        params: {
          count,
          selectedOffer,
        },
      });
    }

    Event.emit('clevertap:welcome_offer', {
      customerId: customer.id,
      step: CleverTapEventEnum.WELCOME_OFFER_SELECTED,
    });

    Event.emit('mixpanel:welcome_offer', {
      customerId: customer.id,
      step: MixPanelEventsEnum.WELCOME_OFFER_SELECTED,
    });

    return {
      success: true,
      screen: CustomerScreenEnum.SBM_WELCOME_OFFER_REDEMPTION_SCREEN,
      promoCode: sbmCustomerWelcomeOffer.promoCode,
      selectedOffer: sbmCustomerWelcomeOffer.offer,
      banner: this.getOfferBannerLink(sbmCustomerWelcomeOffer.offer),
    };
  }

  public async getCurrentScreenWithRedemptionDetails(authUser: Mobile): Promise<Partial<WelcomeOfferResponseType>> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const [sbmCustomerDetail, dcbCustomerDetail] = await Promise.all([
      SbmCustomerDetail.findOneBy({ customerId: customer.id }),
      DcbCustomerDetail.findOneBy({ customerId: customer.id }),
    ]);

    if (!sbmCustomerDetail && !dcbCustomerDetail) {
      throw new UnProcessableException("You haven't applied for the SBM novio Card or DCB novio Card yet.");
    }

    const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.findOneBy({ customerId: customer.id });

    let data = {};

    if (!sbmCustomerWelcomeOffer) {
      Event.emit('clevertap:welcome_offer', {
        customerId: customer.id,
        step: CleverTapEventEnum.WELCOME_OFFER_PAGE_VISITED,
      });

      Event.emit('mixpanel:welcome_offer', {
        customerId: customer.id,
        step: MixPanelEventsEnum.WELCOME_OFFER_PAGE_VISITED,
      });
    } else {
      data = {
        promoCode: sbmCustomerWelcomeOffer.promoCode,
        selectedOffer: sbmCustomerWelcomeOffer.offer,
        banner: this.getOfferBannerLink(sbmCustomerWelcomeOffer.offer),
      };
    }

    return {
      screen: sbmCustomerWelcomeOffer
        ? CustomerScreenEnum.SBM_WELCOME_OFFER_REDEMPTION_SCREEN
        : CustomerScreenEnum.SBM_WELCOME_OFFER_SELECTION_SCREEN,
      ...data,
    };
  }

  public async getOfferRedemptionDetails(authUser: Mobile): Promise<OfferRedemptionDetailsResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.findOneBy({ customerId: customer.id });
    if (!sbmCustomerWelcomeOffer) {
      throw new UnProcessableException("You've not selected the welcome offer yet.");
    }

    Event.emit('clevertap:welcome_offer', {
      customerId: customer.id,
      step: CleverTapEventEnum.WELCOME_OFFER_PARTNER_PAGE_VISITED,
    });

    Event.emit('mixpanel:welcome_offer', {
      customerId: customer.id,
      step: MixPanelEventsEnum.WELCOME_OFFER_PARTNER_PAGE_VISITED,
    });

    return {
      promoCode: sbmCustomerWelcomeOffer.promoCode,
      offerSelectedDate: sbmCustomerWelcomeOffer.offerSelectedDate,
      redirectionUrl: this.getRedirectionUrl(sbmCustomerWelcomeOffer.offer),
    };
  }

  private getRedirectionUrl(offer: WelcomeOfferOptionsEnum): string {
    return offer === WelcomeOfferOptionsEnum.OPTION_1
      ? 'https://credilio.theofferclub.in'
      : 'https://marketplace.thriwe.com/login';
  }

  private getOfferBannerLink(offer: WelcomeOfferOptionsEnum): string {
    return offer === WelcomeOfferOptionsEnum.OPTION_1
      ? 'https://cdn.novio.in/banners/welcome-banner-5k-12052026.webp'
      : 'https://cdn.novio.in/banners/welcome-banner-2k-12052026.webp';
  }

  public getOfferPartnerName(offer: WelcomeOfferOptionsEnum): string {
    return offer === WelcomeOfferOptionsEnum.OPTION_1 ? '4mm' : 'Thriwe';
  }
}

export default new SbmCustomerWelcomeOfferService();
