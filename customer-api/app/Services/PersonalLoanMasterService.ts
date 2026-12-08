import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import PersonalLoanMaster from 'App/Models/PersonalLoanMaster';
import FaqService from './FaqService';

export type PersonalLoanMasterListType = {
  title: string;
  icon: string;
  description: string;
  details: {
    key: string;
    value: string;
  }[];
  loanAmount: number;
  keyHighlight: string;
  cta: {
    text: string;
    action: {
      url: string;
    };
  };
};

export type PersonalLoanMasterResponseType = {
  highestLoanAmount: string;
  data: PersonalLoanMasterListType[];
  banners: BannerResponseType[];
  articles?: BannerResponseType[];
  faqs: {
    question: string;
    answer: string;
  }[];
};

export class PersonalLoanMasterService {
  public async getPersonalLoanMasterList(): Promise<PersonalLoanMasterListType[]> {
    const personalLoans = await PersonalLoanMaster.query()
      .where(PersonalLoanMaster.queryColumn('isActive'), true)
      .orderBy(PersonalLoanMaster.queryColumn('order'), 'asc');

    return personalLoans.map((pl) => {
      return {
        title: pl.title,
        icon: pl.icon,
        description: pl.description,
        details: pl.details.list,
        keyHighlight: pl.keyHighlight,
        loanAmount: pl.loanAmount,
        cta: {
          text: pl.ctaText,
          action: {
            url: pl.ctaUrl,
          },
        },
      };
    });
  }

  public async getPersonalLoanMaster(): Promise<PersonalLoanMasterResponseType> {
    const data = await this.getPersonalLoanMasterList();

    const offerBanners = await OfferBannerService.getBanner({ screen: CustomerScreenEnum.PERSONAL_LOAN_WEB });
    const banners = offerBanners.filter((banner) => banner.type === OfferBannerTypeEnum.PROMOTIONS);
    // const articles = offerBanners.filter((banner) => banner.type === OfferBannerTypeEnum.FOOTER);
    const faqs = await FaqService.getPersonalLoanFaqs();

    const highestLoanAmount = data.reduce((prev, curr) => {
      if (curr.loanAmount > prev) {
        return curr.loanAmount;
      }
      return prev;
    }, 0);

    return {
      data,
      highestLoanAmount: this.formatAmount(highestLoanAmount),
      banners,
      faqs,
    };
  }

  public formatAmount(amountInLakhs: number): string {
    if (amountInLakhs < 1) {
      return `₹${amountInLakhs * 100000}`;
    } else if (amountInLakhs === 1) {
      return `₹1 Lakh`;
    } else if (amountInLakhs < 100) {
      return `₹${amountInLakhs} Lakhs`;
    } else {
      const crores = amountInLakhs / 100;
      const croreLabel = crores === 1 ? 'Crore' : 'Crores';
      const formattedCrores = Number.isInteger(crores) ? crores : crores.toFixed(2);
      return `₹${formattedCrores} ${croreLabel}`;
    }
  }
}

export default new PersonalLoanMasterService();
