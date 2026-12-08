import Customer from 'App/Models/Customer';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import NotificationBannerMaster from 'App/Models/NotificationBannerMaster';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import {
  ComponentActionType,
  ComponentDataValuesType,
  DcbCardButtonActionEnum,
  DcbCardButtonActionMapping,
  IobCardButtonActionEnum,
  IobCardButtonActionMapping,
  SbmCardButtonActionMapping,
} from 'Contracts/enums/ScreenView';
import { isBoolean, isNumber, isString } from 'lodash';
import { DateTime } from 'luxon';
import CustomerSpenseService from './CustomerSpenseService';
import DcbSpenseService from './DcbSpenseService';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import IobSimBindingService from './IobSimBindingService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import CustomerService from './CustomerService';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';

const upiDependentBanners = ['CARD_READY_TO_USE'];

type CustomerSummary = CustomerSbmSummary | CustomerDcbSummary;

class NotificationBannerService {
  private readonly MAX_BANNERS = 4;

  public async getEligibleBannersForCustomer(
    customer: Customer,
    lenderId: LenderEnum,
    simBindingSignature: string,
  ): Promise<ComponentDataValuesType[]> {
    const filteredBanners = await this.filterBanners(customer, lenderId);
    const eligibleBanners = filteredBanners.slice(0, this.MAX_BANNERS);
    return this.buildNotificationBannerData({
      customer,
      notificationBanners: eligibleBanners,
      simBindingSignature,
    });
  }

  private async filterBanners(customer: Customer, lenderId: LenderEnum): Promise<NotificationBannerMaster[]> {
    let activeBanners = await this.getActiveBanners();
    const customerSummary = await this.loadCustomerSummary(customer, lenderId);
    activeBanners = this.filterByLenderId(activeBanners, lenderId);
    activeBanners = this.filterByPhysicalCardActivation(activeBanners, customerSummary);
    activeBanners = this.filterByMinFdAmount(activeBanners, customerSummary);
    activeBanners = this.filterByFirstTransactionDone(activeBanners, customerSummary);
    activeBanners = this.filterByBillGeneration(activeBanners, customerSummary);
    activeBanners = this.filterByBillPaid(activeBanners, customerSummary);
    activeBanners = this.filterByDpd(activeBanners, customerSummary);
    activeBanners = await this.filterUpiDependentBanners(activeBanners, customer);
    return activeBanners;
  }

  private async loadCustomerSummary(customer: Customer, lenderId: LenderEnum): Promise<CustomerSummary> {
    if (lenderId === LenderEnum.CREDILIO_GILD) {
      await customer.load('customerSbmSummary');
      return customer.customerSbmSummary;
    }
    await customer.load('customerDcbSummary');
    return customer.customerDcbSummary;
  }

  private filterByLenderId(banners: NotificationBannerMaster[], lender: LenderEnum): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isString(banner.lenderId)) {
        return banner.lenderId === lender;
      }

      return true;
    });
  }

  private filterByPhysicalCardActivation(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isBoolean(banner.physicalCardActivated)) {
        return customerSummary?.physicalCardActivated === banner.physicalCardActivated && !customerSummary?.cardClosed;
      }
      if (customerSummary?.cardClosed) {
        return false;
      }
      return true;
    });
  }

  private filterByMinFdAmount(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isNumber(banner.minFdAmount)) {
        const fdAmount = customerSummary?.threshold;
        if (!isNumber(fdAmount) || fdAmount < banner.minFdAmount) {
          return false;
        }
      }

      return true;
    });
  }

  private filterByFirstTransactionDone(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isBoolean(banner.isFirstTransactionCompleted)) {
        const isFirstTransactionCompleted =
          customerSummary?.numberOfTransactions && customerSummary.numberOfTransactions > 0;
        return isFirstTransactionCompleted === banner.isFirstTransactionCompleted;
      }

      return true;
    });
  }

  private filterByBillGeneration(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isBoolean(banner.isBillGenerated)) {
        const hasBillGenerated = !!customerSummary?.statementGeneratedDate;
        return hasBillGenerated === banner.isBillGenerated;
      }

      return true;
    });
  }

  private filterByBillPaid(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isBoolean(banner.isBillPaid)) {
        return customerSummary?.billPaid === banner.isBillPaid;
      }

      return true;
    });
  }

  private filterByDpd(
    banners: NotificationBannerMaster[],
    customerSummary: CustomerSummary,
  ): NotificationBannerMaster[] {
    return banners.filter((banner) => {
      if (isBoolean(banner.hasDpd)) {
        return customerSummary?.hasDpd === banner.hasDpd;
      }

      return true;
    });
  }

  private async filterUpiDependentBanners(
    banners: NotificationBannerMaster[],
    customer: Customer,
  ): Promise<NotificationBannerMaster[]> {
    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);
    return banners.filter((banner) => {
      if (upiDependentBanners.includes(banner.id) && !eligibleForUpi) {
        return false;
      }

      return true;
    });
  }

  private async getActiveBanners(): Promise<NotificationBannerMaster[]> {
    return NotificationBannerMaster.query()
      .where('isActive', true)
      .where((query) => query.where('expiryDate', '>', DateTime.now().toSQL()).orWhereNull('expiryDate'))
      .orderBy('order', 'asc');
  }

  private async buildNotificationBannerData({
    customer,
    notificationBanners,
    simBindingSignature,
  }: {
    customer: Customer;
    notificationBanners: NotificationBannerMaster[];
    simBindingSignature: string;
  }): Promise<ComponentDataValuesType[]> {
    return Promise.all(
      notificationBanners.map(async (notificationBanner) => {
        const notificationAction = await this.resolveSimBindingAction({
          lenderId: notificationBanner.lenderId,
          customer,
          notificationBanner,
          simBindingSignature,
        });

        return {
          heading: notificationBanner.heading,
          subHeading: notificationBanner.subHeading,
          icon: notificationBanner.icon,
          action: notificationAction,
        };
      }),
    );
  }

  private async resolveSimBindingAction({
    lenderId,
    customer,
    notificationBanner,
    simBindingSignature,
  }: {
    lenderId: LenderEnum;
    customer: Customer;
    notificationBanner: NotificationBannerMaster;
    simBindingSignature: string;
  }): Promise<ComponentActionType> {
    let notificationAction = notificationBanner.action;

    if (lenderId === LenderEnum.CREDILIO_GILD) {
      if (!customer.customerSbmLeadDetails) {
        await customer.load('customerSbmLeadDetails');
      }
      const screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
        sbmLeadDetails: customer.customerSbmLeadDetails,
        simBindingSignature,
      });
      const targetScreen =
        !screenAndAction?.targetScreen || screenAndAction?.targetScreen === CustomerScreenEnum.MPIN_SCREEN
          ? SbmScreenResolver.getLandingScreen(customer)
          : screenAndAction.targetScreen;

      const action: Record<string, string | undefined> = {
        target: screenAndAction.target,
        screen: targetScreen,
      };
      let cardAction = SbmCardButtonActionMapping[notificationBanner.actionType];
      if (screenAndAction.simBindingRequired) {
        cardAction = {
          ...cardAction,
          ...action,
          mode: SpenseModuleEnum.DASHBOARD,
        };
      }
      notificationAction = {
        ...action,
        ...cardAction,
        ctaText: notificationBanner.action?.ctaText,
      };

      if (notificationAction.mode !== SpenseModuleEnum.PAY_NOW) {
        const sbmAction = notificationAction as ComponentActionType & {
          screen?: CustomerScreenEnum;
          nextScreen?: CustomerScreenEnum;
        };
        if (sbmAction.screen) {
          sbmAction.screen = SbmScreenResolver.resolveScreen(sbmAction.screen, customer);
        }
        if (sbmAction.nextScreen) {
          sbmAction.nextScreen = SbmScreenResolver.resolveScreen(sbmAction.nextScreen, customer);
        }
      }
    }

    if (lenderId === LenderEnum.DCB_NOVIO) {
      if (!customer.customerDcbLeadDetails) {
        await customer.load('customerDcbLeadDetails');
      }
      const screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
        dcbLeadDetails: customer.customerDcbLeadDetails,
        simBindingSignature,
      });
      const action: Record<string, string | undefined> = {
        target: screenAndAction.target,
        screen: screenAndAction.targetScreen,
      };

      let cardAction = DcbCardButtonActionMapping[notificationBanner.actionType as DcbCardButtonActionEnum];
      if (screenAndAction.simBindingRequired) {
        cardAction = {
          ...cardAction,
          ...action,
          mode: SpenseModuleEnum.DASHBOARD,
        };
      }
      notificationAction = {
        ...action,
        ...cardAction,
        ctaText: notificationBanner.action?.ctaText,
      };
    }

    if (lenderId === LenderEnum.IOB_NOVIO) {
      const iobCustomerDeatil = await IobCustomerDetail.findOneBy({ customerId: customer.id });

      let screenAndAction;

      if (iobCustomerDeatil) {
        screenAndAction = await IobSimBindingService.getScreenAndActionForIobBanner({
          iobLeadDetails: iobCustomerDeatil,
          simBindingSignature,
        });
      }

      const action: Record<string, string | undefined> = {
        target: screenAndAction?.target,
        screen: screenAndAction?.targetScreen,
      };

      let cardAction = IobCardButtonActionMapping[notificationBanner.actionType as IobCardButtonActionEnum];
      if (screenAndAction?.simBindingRequired) {
        cardAction = {
          ...cardAction,
          ...(screenAndAction ? action : {}),
          mode: SpenseModuleEnum.DASHBOARD,
        };
      }
      notificationAction = {
        ...(screenAndAction ? action : {}),
        ...cardAction,
        ctaText: notificationBanner.action?.ctaText,
      };
    }
    return notificationAction as ComponentActionType;
  }
}

export default new NotificationBannerService();
