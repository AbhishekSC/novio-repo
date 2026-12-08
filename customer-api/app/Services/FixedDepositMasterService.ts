import UnProcessableException from 'App/Exceptions/UnProcessableException';
import CustomerService from './CustomerService';
import FixeraService from 'App/Libraries/Fixera';
import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import FixedDepositMaster from 'App/Models/FixedDepositMaster';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import FaqService from './FaqService';
import Utils from 'App/Utils/Utils';

export type CtaType = {
  text: string;
  id: number;
  action: {
    url: string;
  };
};

export type FixedDepositMasterListType = {
  title: string;
  icon: string;
  gradient: string;
  keyHighlight: string;
  interestRate: number;
  cta: CtaType;
};

export type FixedDepositMasterListResponseType = {
  title: string;
  icon: string;
  gradient: string;
  keyHighlight: string;
  interestRate: string;
  cta: CtaType;
};

export type FixedDepositMasterResponseType = {
  highestInterestRate: number;
  data: FixedDepositMasterListResponseType[];
  banners: BannerResponseType[];
  articles?: BannerResponseType[];
  faqs: {
    question: string;
    answer: string;
  }[];
};

export enum FixeraRedirectEnum {
  FD_DETAIL = 'fd_detail',
  PORTFOLIO = 'portfolio',
}
class FixedDepositMasterService {
  public async getFdLandingPage(): Promise<FixedDepositMasterResponseType> {
    const fixedDeposits = await this.getAllFixedDepositDetails();
    const highestInterestRate = Math.max(...fixedDeposits.map((fd) => fd.interestRate));
    const allFixedDeposits = fixedDeposits.map((fd) => ({ ...fd, interestRate: fd.interestRate + '%' }));
    const offerBanners = await OfferBannerService.getBanner({ screen: CustomerScreenEnum.FIXED_DEPOSIT_WEB });
    const banners = offerBanners.filter((banner) => banner.type === OfferBannerTypeEnum.PROMOTIONS);
    // const articles = offerBanners.filter((banner) => banner.type === OfferBannerTypeEnum.FOOTER);
    const faqs = await FaqService.getFixedDepositFaqs();

    return {
      highestInterestRate,
      data: allFixedDeposits,
      banners,
      faqs,
    };
  }

  public async getAllFixedDepositDetails(): Promise<FixedDepositMasterListType[]> {
    const fixedDeposits = await FixedDepositMaster.query()
      .where(FixedDepositMaster.queryColumn('isActive'), true)
      .orderBy(FixedDepositMaster.queryColumn('interestRate'), 'desc');

    return fixedDeposits.map((fd) => ({
      icon: fd.icon,
      gradient: fd.gradient,
      title: fd.issuer,
      keyHighlight: fd.keyHighlight,
      interestRate: fd.interestRate,
      cta: {
        text: 'Book Now',
        id: fd.id,
        action: { url: `customer/v1/fixed-deposit/${fd.id}` },
      },
    }));
  }

  public async getFixedDepositLink(
    authUser: Mobile,
    { fixedDepositId }: { fixedDepositId: number },
  ): Promise<{ url: string }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const fixedDepositDetails = await FixedDepositMaster.find(fixedDepositId);
    if (!fixedDepositDetails) {
      throw new UnProcessableException('Service not Available. Please Try again later #1');
    }

    let fixeraUserId;
    if (!customer.meta.fixeraUserId) {
      fixeraUserId = await FixeraService.createFixeraCustomer(customer.mobile);
      if (!fixeraUserId?.userId) {
        throw new UnProcessableException('Service not Available. Please Try again later #2');
      }

      const meta = Object.assign({}, customer.meta, { fixeraUserId: fixeraUserId.userId });
      await Customer.validateUpdate(customer.id, { meta });
    }

    const authToken = await FixeraService.generateAuthToken(customer.mobile);
    if (!authToken?.token) {
      throw new UnProcessableException('Service not available. Please Try again later #3');
    }

    return this.generateRedirectionLink({ authToken: authToken.token, fixedDepositDetails });
  }

  private fixeraBaseUrl: string = Utils.isProduction()
    ? 'https://credilio.fixerra.in/login?'
    : 'https://credilio.dev.fixerra.in/login?';

  public async generateRedirectionLink({
    authToken,
    fixedDepositDetails,
  }: {
    authToken: string;
    fixedDepositDetails: FixedDepositMaster;
  }): Promise<{ url: string }> {
    const queryParams = {
      authCode: authToken,
      issuer: fixedDepositDetails.issuerId,
      tenure: fixedDepositDetails.tenure.toString(),
      amount: fixedDepositDetails.amount.toString(),
      payout: fixedDepositDetails.payout,
      senior: fixedDepositDetails.meta.senior.toString(),
      tax: fixedDepositDetails.meta.tax.toString(),
      women: fixedDepositDetails.meta.women.toString(),
      renewal: fixedDepositDetails.meta.renewal.toString(),
      redirect: fixedDepositDetails.redirect,
    };

    return { url: `${this.fixeraBaseUrl}${new URLSearchParams(queryParams).toString()}` };
  }

  public async getFixedDepositPortfoliolink(authUser: Mobile): Promise<{ url: string; navBarTitle: string }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    let fixeraUserId = customer.meta?.fixeraUserId;
    if (!fixeraUserId) {
      const createdUser = await FixeraService.createFixeraCustomer(customer.mobile);
      if (!createdUser?.userId) {
        throw new UnProcessableException('Service not Available. Please Try again later');
      }

      fixeraUserId = createdUser.userId;
      const meta = Object.assign({}, customer.meta, { fixeraUserId });
      await Customer.validateUpdate(customer.id, { meta });
    }

    const authToken = await FixeraService.generateAuthToken(customer.mobile);
    if (!authToken?.token) {
      throw new UnProcessableException('Service not available. Please Try again later');
    }

    const queryParams = {
      authCode: authToken.token,
      redirect: FixeraRedirectEnum.PORTFOLIO,
    };

    return {
      url: `${this.fixeraBaseUrl}${new URLSearchParams(queryParams).toString()}`,
      navBarTitle: 'My Investments',
    };
  }
}

export default new FixedDepositMasterService();
