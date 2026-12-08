import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export type LenderStatusDateField = 'issuedAt' | 'rejectedAt' | 'cardClosedAt';

export type LenderStatusCategoryConfigType = {
  homeExperience: UserCategoryEnum;
  priority: number;
  sortCol?: LenderStatusDateField;
};

export const lenderTierOrder: Partial<Record<LenderEnum, number>> = {
  [LenderEnum.YES_NOVIO]: 4,
  [LenderEnum.SBM]: 3,
  [LenderEnum.DCB_NOVIO]: 2,
  [LenderEnum.IOB_NOVIO]: 1,
};

export const lenderUserCategoryByStatus: Partial<
  Record<LenderEnum, Partial<Record<CustomerNovioCardStatus, LenderStatusCategoryConfigType>>>
> = {
  [LenderEnum.YES_NOVIO]: {
    [CustomerNovioCardStatus.ISSUED]: {
      homeExperience: UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
      priority: 7,
      sortCol: 'issuedAt',
    },
    [CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 6,
    },
    [CustomerNovioCardStatus.INITIATED]: {
      homeExperience: UserCategoryEnum.YES_BANK_INTERMEDIATE_USER,
      priority: 5,
    },
    [CustomerNovioCardStatus.REJECTED]: {
      homeExperience: UserCategoryEnum.SECURED_CARD_NEW_USER,
      priority: 2,
      sortCol: 'rejectedAt',
    },
    [CustomerNovioCardStatus.CARD_CLOSED]: {
      homeExperience: UserCategoryEnum.SECURED_CARD_NEW_USER,
      priority: 2,
    },
    [CustomerNovioCardStatus.NOT_INITIATED]: {
      homeExperience: UserCategoryEnum.YES_BANK_NEW_USER,
      priority: 1,
    },
  },
  [LenderEnum.SBM]: {
    [CustomerNovioCardStatus.ISSUED]: {
      homeExperience: UserCategoryEnum.CARD_ISSUED_USER,
      priority: 7,
      sortCol: 'issuedAt',
    },
    [CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 6,
    },
    [CustomerNovioCardStatus.INITIATED]: {
      homeExperience: UserCategoryEnum.INTERMEDIATE_USER,
      priority: 5,
    },
    [CustomerNovioCardStatus.REJECTED]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 4,
      sortCol: 'rejectedAt',
    },
    [CustomerNovioCardStatus.CARD_CLOSED]: {
      homeExperience: UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER,
      priority: 3,
      sortCol: 'cardClosedAt',
    },
    [CustomerNovioCardStatus.NOT_INITIATED]: {
      homeExperience: UserCategoryEnum.SECURED_CARD_NEW_USER,
      priority: 1,
    },
  },
  [LenderEnum.DCB_NOVIO]: {
    [CustomerNovioCardStatus.ISSUED]: {
      homeExperience: UserCategoryEnum.DCB_CARD_ISSUED_USER,
      priority: 7,
      sortCol: 'issuedAt',
    },
    [CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 6,
    },
    [CustomerNovioCardStatus.INITIATED]: {
      homeExperience: UserCategoryEnum.DCB_INTERMEDIATE_USER,
      priority: 5,
    },
    [CustomerNovioCardStatus.REJECTED]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 4,
      sortCol: 'rejectedAt',
    },
    [CustomerNovioCardStatus.CARD_CLOSED]: {
      homeExperience: UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER,
      priority: 3,
      sortCol: 'cardClosedAt',
    },
    [CustomerNovioCardStatus.NOT_INITIATED]: {
      homeExperience: UserCategoryEnum.DCB_NEW_USER,
      priority: 1,
    },
  },
  [LenderEnum.IOB_NOVIO]: {
    [CustomerNovioCardStatus.ISSUED]: {
      homeExperience: UserCategoryEnum.IOB_CARD_ISSUED_USER,
      priority: 7,
      sortCol: 'issuedAt',
    },
    [CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 6,
    },
    [CustomerNovioCardStatus.INITIATED]: {
      homeExperience: UserCategoryEnum.IOB_INTERMEDIATE_USER,
      priority: 5,
    },
    [CustomerNovioCardStatus.REJECTED]: {
      homeExperience: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      priority: 4,
      sortCol: 'rejectedAt',
    },
    [CustomerNovioCardStatus.CARD_CLOSED]: {
      homeExperience: UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER,
      priority: 3,
    },
    [CustomerNovioCardStatus.NOT_INITIATED]: {
      homeExperience: UserCategoryEnum.IOB_NEW_USER,
      priority: 1,
    },
  },
};

export const crossLenderOverrideMap: Record<string, UserCategoryEnum> = {
  SBM_REJECTED__DCB_NOVIO_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
  DCB_NOVIO_REJECTED__SBM_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
  SBM_REJECTED__IOB_NOVIO_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
  IOB_NOVIO_REJECTED__SBM_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
  DCB_NOVIO_REJECTED__IOB_NOVIO_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
  IOB_NOVIO_REJECTED__DCB_NOVIO_REJECTED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,

  SBM_REJECTED__DCB_NOVIO_NOT_INITIATED: UserCategoryEnum.SBM_REJECTED_AND_DCB_NEW_USER,
  DCB_NOVIO_REJECTED__SBM_NOT_INITIATED: UserCategoryEnum.DCB_REJECTED_AND_SBM_NEW_USER,
  IOB_NOVIO_REJECTED__SBM_NOT_INITIATED: UserCategoryEnum.IOB_REJECTED_AND_SBM_NEW_USER,

  SBM_CARD_CLOSED__DCB_NOVIO_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
  DCB_NOVIO_CARD_CLOSED__SBM_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
  SBM_CARD_CLOSED__IOB_NOVIO_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
  IOB_NOVIO_CARD_CLOSED__SBM_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
  DCB_NOVIO_CARD_CLOSED__IOB_NOVIO_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
  IOB_NOVIO_CARD_CLOSED__DCB_NOVIO_CARD_CLOSED: UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,

  SBM_CARD_CLOSED__DCB_NOVIO_NOT_INITIATED: UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER,
  DCB_NOVIO_CARD_CLOSED__SBM_NOT_INITIATED: UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER,
  IOB_NOVIO_CARD_CLOSED__SBM_NOT_INITIATED: UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER,
};

export const idleLenderStatuses: CustomerNovioCardStatus[] = [
  CustomerNovioCardStatus.NOT_INITIATED,
  CustomerNovioCardStatus.NOT_ELIGIBLE,
];

export const activeJourneyStatuses: CustomerNovioCardStatus[] = [
  CustomerNovioCardStatus.ISSUED,
  CustomerNovioCardStatus.INITIATED,
  CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
];
