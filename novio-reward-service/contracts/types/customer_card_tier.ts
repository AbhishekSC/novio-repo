export type CardSummaryType = {
  sbm?: { cardIssued: boolean; creditCardThreshold?: number; cardClosed?: boolean };
  dcb?: { cardIssued: boolean; creditCardThreshold?: number; cardClosed?: boolean; entityId?: string };
  yesBank?: { isCardIssued: boolean };
  iob?: { isCardIssued: boolean; fdAmount?: number };
};
