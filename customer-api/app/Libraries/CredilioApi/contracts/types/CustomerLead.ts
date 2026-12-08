export type CustomerLeadInput = {
  pan: string;
  email: string;
  gender: string;
  pincode: number;
  fullName: string;
  birthDate: string;
  employmentType: string;
};

export type CustomerLeadMeta = {
  pendingActions: string[];
};

export type CustomerLeadAction = {
  current: string;
  currentValue: string;
  next: string;
  nextValue: string;
  clickable: boolean;
  clickableByAdmin: boolean;
  screen: string;
  canDisplay: boolean;
  display: boolean;
  subStatus: string | null;
};

export type CustomerLeadBureauDisplay = {
  minBureauScore: number;
  maxBureauScore: number;
  displayKey: string;
  displayColor: string;
  backgroundColor: string;
  textColor: string;
  displayTitle: string;
  bureauLabel: string;
};

export type CustomerLeadResponseType = {
  id: number;
  pincode: number;
  productId: string;
  lenderId: string | null;
  mobile: number;
  name: string;
  input: CustomerLeadInput;
  userId: number;
  milestone: string;
  status: string;
  subStatus: string | null;
  createdDate: string;
  city: string;
  state: string;
  applicationFormId: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  medium: string | null;
  organizationId: string | null;
  subProductId: string | null;
  platform: string;
  source: string;
  meta: CustomerLeadMeta;
  bureauStatus: string;
  agentId: string | null;
  partnerId: string | null;
  isReassigned: boolean;
  utmSource: string | null;
  utmCampaign: string | null;
  utmOrganizationCode: string | null;
  utmAdvisorCode: string | null;
  utmAgentId: string | null;
  utmCard: string | null;
  utmPartnerName: string | null;
  utmApplyFor: string | null;
  utmCustomerId: string | null;
  panName: string | null;
  isNameEdited: boolean;
  isBureau: boolean;
  createdByPartnerAgent: boolean;
  action: CustomerLeadAction;
  isUtmLead: boolean;
  isShortLinkLead: boolean;
  isAipApproved: boolean;
  tag: string;
  bureauDisplay: CustomerLeadBureauDisplay;
};
