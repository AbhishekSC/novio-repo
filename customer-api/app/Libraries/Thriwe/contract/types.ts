export type ThriweApiConfig = {
  apiKey: string;
  projectCode: string;
};

export type BenefitGroupType = {
  objectId: string;
  name: string;
  displayName: string;
  thriweName: string;
  benefitWorth: number;
  benefitWorthCurrency: string;
  benefitGroupCost: number;
  shortDescription: string;
  longDescription: string;
  groupId: string;
  variant: number;
  validityType: string;
  displayPicture: string;
  coverPicture: string;
  groupCategory: string;
};

export type BenefitGroupDetailType = {
  objectId: string;
  name: string;
  allocationDetails: {
    id: string;
    type: string;
    name: string;
    logo: string;
  };
  remainingBookings: number;
  images: {
    coverImageMobile: string;
    coverImageWeb: string;
    displayImageMobile: string;
    displayImageWeb: string;
    logo: string;
    bannersMobile: number;
    bannersWeb: string;
  };
  longDescription: string;
  shortDescription: string;
  benefitOffered: string;
  termsAndCondition: string;
  redemptionProcess: string;
  thirdPartyUrl: string;
  bookingWorkflowId: string;
  tat: {
    delayedMinTat: number;
    delayedMinTatUnit: number;
    delayedMaxTat: number;
    delayedMaxTatUnit: number;
    delayedCancelTat: number;
    delayedCancelTatUnit: number;
    confirmationMinTat: number;
    confirmationMinTatUnit: number;
    confirmationMaxTat: number;
    confirmationMaxTatUnit: number;
  };
  bookingType: {
    name: string;
    typeId: number;
    redemptionType: {
      id: string;
      name: string;
    };
  };
  carTypes: [
    {
      carType: string;
      passengers: number;
      babySeats: number;
      luggages: number;
      minMax: string;
      image: string;
      imageUrl: string;
      type: string;
    },
  ];
  airports: null;
  totalCount: number;
  priority: number;
  coin: {
    minValue: number;
    maxValue: number;
    isActive: false;
  };
  category: {
    id: string;
    name: string;
    logo: string;
  };
  partner: {
    id: string;
    name: string;
    logo: string;
  };
  isClaimAllowed: boolean;
  prices: {
    customSellingPrice: number;
    currency: string;
  };
  quota: {
    discountPecentage: number;
    delayedMinValue: number;
    delayedMinTat: number;
    delayedMinTatUnit: number;
    delayedMaxValue: number;
    delayedMaxTat: number;
    delayedMaxTatUnit: number;
  };
};

export type ThriweValuePackResponseType = BenefitGroupType & {
  benefitGroupConfig: {
    count: number;
    results: BenefitGroupDetailType[];
  } | null;
};

export type UserMembershipType = {
  objectId: string;
  benefitGroupId: string;
  benefitGroup: {
    id: string;
    name: string;
    displayName: string;
  };
  expiryDate: string;
  applicableDate: string;
  membershipId: string;
  isActive: boolean;
  programCode: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
};
